from __future__ import annotations

from datetime import datetime, timedelta
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Path, Request
from fastapi.security import HTTPAuthorizationCredentials

from app.clients.ez import EzClient
from app.core.types import OTBenefitType, OTType, TicketStatus
from app.routers.common import get_ez_bearer_token, get_user_id, security
from app.schemas.requests import (
    RegisterOTRequest,
    RegisterWFHRequest,
)
from app.schemas.responses import GetTicketsResponse

router = APIRouter(prefix="", tags=["actions"])

MAX_RANGE_DAYS = 366


def _dates_between_inclusive(from_date: str, to_date: str) -> List[str]:
    try:
        start = datetime.strptime(from_date, "%Y-%m-%d")
        end = datetime.strptime(to_date, "%Y-%m-%d")
        # strptime also accepts "2026-1-5", but the text is sent to EZ as it is.
        if [start.date().isoformat(), end.date().isoformat()] != [from_date, to_date]:
            raise ValueError("not zero-padded")
    except ValueError as exc:
        raise HTTPException(
            status_code=400, detail="Invalid date format. Use YYYY-MM-DD."
        ) from exc

    if start > end:
        raise HTTPException(status_code=400, detail="to_date must be >= from_date")
    if (end - start).days >= MAX_RANGE_DAYS:
        raise HTTPException(
            status_code=400, detail=f"Choose {MAX_RANGE_DAYS} days or fewer."
        )

    return [
        (start + timedelta(days=day)).isoformat()
        for day in range((end - start).days + 1)
    ]


@router.post("/wfh/register")
def register_wfh(
    req: RegisterWFHRequest,
    user_id: str = Depends(get_user_id),
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    request: Request = None,
):
    """Register Work From Home for a date range.

    Request body:
    Authentication:
    - Use HTTP Bearer in the Authorization header. In Swagger, click "Authorize" and enter
      `Bearer <token>` obtained from `/login`.
    - from_date, to_date: Inclusive date range in YYYY-MM-DD
    - reason: Optional reason text

    Behavior:
    - Logs in to obtain a token, fetches user_id,
      and submits a single WFH registration for the entire date range.

    Returns:
    - status: "ok" if submission succeeds
    - user_id: EZ user ID
    - from_date: Start date of the range
    - to_date: End date of the range

    Errors:
    - 400: Validation failures or EZ API rejection
    - 401: Missing or expired EZ session
    - 502, 504: EZ failed or did not respond; it may still have accepted the request
    """
    client = EzClient()
    token = get_ez_bearer_token(credentials, request)
    dates = _dates_between_inclusive(req.from_date, req.to_date)
    client.register_wfh(
        token=token,
        user_id=user_id,
        from_date=req.from_date,
        to_date=req.to_date,
        reason=req.reason,
    )
    return {
        "status": "ok",
        "user_id": user_id,
        "from_date": req.from_date,
        "to_date": req.to_date,
        "dates": dates,
    }


@router.post("/ot/register")
def register_ot(
    req: RegisterOTRequest,
    user_id: str = Depends(get_user_id),
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    request: Request = None,
):
    """Register Overtime for a date range and time window.

    Request body:
    Authentication:
    - Use HTTP Bearer in the Authorization header. In Swagger, click "Authorize" and enter
      `Bearer <token>` obtained from `/login`.
    - from_date, to_date: Inclusive date range in YYYY-MM-DD
    - from_time, to_time: HH:MM (24h) time window applied to each date
    - ot_type: PLAN or ADDITIONAL
    - ot_benefit_type: DILIGENCE, COMPENSATION, or SALARY
    - reason: Optional reason text

    Behavior:
    - Logs in to obtain a token, fetches user_id, expands dates inclusively,
      and submits an OT registration for each date with the time window.

    Returns:
    - status: "ok" if all submissions succeed
    - user_id: EZ user ID
    - dates: List of ISO-8601 datetime strings for each submitted day

    Errors:
    - 400: Validation failures or EZ API rejection
    - 401: Missing or expired EZ session
    - 502, 504: EZ failed or did not respond; it may still have accepted the request
    """
    client = EzClient()
    token = get_ez_bearer_token(credentials, request)
    dates = _dates_between_inclusive(req.from_date, req.to_date)
    ot_type_value = (
        OTType.PLAN if req.ot_type == "PLAN" else OTType.ADDITIONAL
    ).value
    ot_benefit_value = OTBenefitType[req.ot_benefit_type]
    client.register_ot(
        token=token,
        user_id=user_id,
        dates=dates,
        from_time=req.from_time,
        to_time=req.to_time,
        ot_type=ot_type_value,
        ot_benefit_type=ot_benefit_value,
        reason=req.reason,
    )
    return {"status": "ok", "user_id": user_id, "dates": dates}


@router.get("/tickets")
def get_all_tickets(
    ticket_status: str = TicketStatus.Pending.name,
    page_size: int = 100,
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    request: Request = None,
) -> list[GetTicketsResponse]:
    """Fetch tickets from EZ by ticket status and page size.

    ticket_status is accepted as an integer query parameter to avoid
    FastAPI/Pydantic enum coercion issues. It will be validated and
    converted to the internal TicketStatus enum before calling the client.
    """
    client = EzClient()
    token = get_ez_bearer_token(credentials, request)
    all_tickets = client.get_all_tickets(token, ticket_status, page_size)
    return [
        GetTicketsResponse(
            ticket_id=ticket["Ticket"],
            owner=ticket.get("RegisterName") or "",
            status=TicketStatus.Pending.name
            if ticket.get("Status") == TicketStatus.Pending.value
            else TicketStatus.Following.name,
            reason=ticket.get("Reason") or "",
            approver=ticket.get("PreUserName") or ticket.get("NextUserNames") or "",
            created_at=ticket.get("RegisterDate") or "",
        )
        for ticket in all_tickets
    ]


@router.get("/calendar")
def get_calendar(
    from_date: str,
    to_date: str,
    language: str = "vi",
    user_id: str = Depends(get_user_id),
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    request: Request = None,
):
    """Fetch timecard calendar data for the logged-in user.
    
    Returns daily shift/event data (HC, OFF, overtime, business trips)
    color-coded by shift type.
    """
    client = EzClient()
    token = get_ez_bearer_token(credentials, request)
    return client.get_calendar_data(token, user_id, from_date, to_date, language)


@router.post("/tickets/{ticket_id}/reject")
def reject_ticket(
    ticket_id: int = Path(description="ID of the ticket to cancel"),
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    request: Request = None,
):
    """Cancel a ticket by its ID.

    Request parameters:
    - ticket_id: ID of the ticket to cancel

    Authentication:
    - Use HTTP Bearer in the Authorization header. In Swagger, click "Authorize" and enter
      `Bearer <token>` obtained from `/login`.

    Behavior:
    - Logs in to obtain a token and submits a cancellation request for the specified ticket ID.

    Returns:
    - status: "ok" if the cancellation succeeds
    - ticket_id: The ID of the cancelled ticket

    Errors:
    - 400: Validation failures or EZ API rejection
    - 401: Missing or expired EZ session
    - 502, 504: EZ failed or did not respond; it may still have accepted the request
    """
    client = EzClient()
    token = get_ez_bearer_token(credentials, request)
    client.reject_ticket_by_id(token, ticket_id)
    return {"message": "Successfully reject the ticket", "ticket_id": ticket_id}
