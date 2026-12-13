from __future__ import annotations

import logging
import os
from datetime import datetime, timezone
from typing import Any, Iterable, Tuple

import httpx

from app.core.constants import EZ_APIS
from app.core.exceptions import (
    EzException,
    EzTimeoutException,
    EzUnauthorizedException,
    EzUnavailableException,
)
from app.core.types import OTBenefitType, TicketStatus

logger = logging.getLogger(__name__)

SESSION_EXPIRED = "Your EZ session has expired. Please sign in again."


def _request(
    method: str, url: str, *, error: str, token: str | None = None, **kwargs: Any
) -> httpx.Response:
    """Call EZ and return its 200 response.

    Any other outcome raises an EzException with a message that is safe to show. EZ's own
    response text is not included, because it can contain internal details.
    """
    if token:
        kwargs["headers"] = {"Authorization": f"bearer {token}"}
    path = url.partition("?")[0]  # Never log the query: a file link may carry a key.
    try:
        response = httpx.request(method, url, **kwargs)
    except (httpx.HTTPError, httpx.InvalidURL) as exc:
        logger.warning("EZ %s %s failed: %s", method, path, type(exc).__name__)
        raise EzTimeoutException("EZ did not respond. Please try again later.") from exc

    if response.status_code == 200:
        return response
    logger.warning("EZ %s %s returned %s", method, path, response.status_code)
    if response.status_code == 401 and token:
        raise EzUnauthorizedException(SESSION_EXPIRED)
    if response.status_code >= 500:
        raise EzUnavailableException(f"{error} EZ reported an internal error.")
    raise EzException(error)


UNREADABLE = "EZ sent a reply that could not be read."


def _json(response: httpx.Response) -> Any:
    try:
        return response.json()
    except ValueError as exc:
        raise EzUnavailableException(UNREADABLE) from exc


def _data(response: httpx.Response, expected: type) -> Any:
    """Return the "Data" part of an EZ reply, or None when it is missing or null."""
    body = _json(response)
    data = body.get("Data") if isinstance(body, dict) else None
    if data is not None and not isinstance(data, expected):
        raise EzUnavailableException(UNREADABLE)
    return data


def check_permission(username: str) -> bool:
    """Check if EZ Tool integration is permitted.

    Returns:
        bool: True if permitted, False otherwise.
    """
    user_whitelist = os.environ.get("USER_WHITELIST", None)
    if not user_whitelist:
        return True  # Enable full access if no whitelist is set
    return username in user_whitelist.split(",")


class EzClient:
    """Client wrapper for EZ APIs."""

    def login(self, username: str, password: str) -> str:
        if not check_permission(username):
            raise EzUnauthorizedException(
                f"User ({username}) is not permitted to use EZ Tool integration."
            )

        payload = {"UserName": username, "Password": password}
        refused = "EZ refused the sign-in. Check your email and password."
        try:
            response = _request(
                "POST", EZ_APIS["signin"], error=refused, json=payload, timeout=10
            )
        except EzUnavailableException:
            raise
        except EzException as exc:
            raise EzUnauthorizedException(refused) from exc
        body = _json(response)
        token = body.get("Token") if isinstance(body, dict) else None
        if not token or not isinstance(token, str):
            raise EzUnauthorizedException(refused)
        return token

    def get_user_profile(self, token: str) -> dict:
        try:
            response = _request(
                "GET",
                EZ_APIS["profile"],
                error="Couldn't load your profile.",
                token=token,
                timeout=10,
            )
        except EzUnavailableException:
            raise
        except EzException as exc:
            # The request carries nothing but the token, so a refusal means the token is bad.
            raise EzUnauthorizedException(SESSION_EXPIRED) from exc
        profile = _data(response, dict)
        if not profile:
            raise EzUnauthorizedException(SESSION_EXPIRED)
        if not profile.get("ID"):
            raise EzUnavailableException(UNREADABLE)
        return profile

    def register_wfh(
        self, *, token: str, user_id: str, from_date: str, to_date: str, reason: str
    ) -> None:
        payload = {
            "Type": "day",
            "NhomPhuCap": None,
            "IsTomorrowFromTime": False,
            "IsTomorrowToTime": False,
            "FromTime": "08:00:00",
            "ToTime": "08:00:00",
            "CTPhi": "",
            "Distance": 0,
            "PhuongTienDiChuyen": "",
            "LoaiCongTac": 6,
            "GhiChu": reason,
            "LyDo": reason,
            "TenCty": "",
            "DiaChiCT": "",
            "NguoiLienHe": "",
            "ThongTinLienLac": "",
            "NotifyEmail": [],
            "UserRequest": [user_id],
            "From": f"{from_date}T00:00:00.000Z",
            "To": f"{to_date}T00:00:00.000Z",
        }

        _request(
            "POST",
            EZ_APIS["wfh"],
            error="EZ did not accept this work-from-home request.",
            token=token,
            json=payload,
            timeout=15,
        )

    def register_ot(
        self,
        *,
        token: str,
        user_id: str,
        dates: Iterable[str],
        from_time: str,
        to_time: str,
        ot_type: int,
        ot_benefit_type: OTBenefitType = OTBenefitType.DILIGENCE,
        reason: str = "",
    ) -> None:
        base_payload = {
            "Type": "Period",
            "GhiChu": reason,
            "CaDau": 0,
            "CaGiua": 0,
            "CaCuoi": 0,
            "ReasonOT": reason,
            "Khoang1": {
                "FromTime": f"{from_time}:00",
                "ToTime": f"{to_time}:00",
                "IsTomorrowFromTime": False,
                "IsTomorrowToTime": False,
            },
            "Khoang2": None,
            "Khoang3": None,
            "OTIndex1": 0,
            "OTIndex2": 0,
            "OTIndex3": 0,
            "OTExamineFor1": ot_benefit_type.value,
            "OTExamineFor2": ot_benefit_type.value,
            "OTExamineFor3": ot_benefit_type.value,
            "ScaleForSalary1": 0,
            "ScaleForSalary2": 0,
            "ScaleForSalary3": 0,
            "WorkingPlace": "1",
            "NotifyEmail": [],
            "UserRequest": [user_id],
            "OTType": ot_type,
            "Reason1": {"GroupReason": None, "DetailReason": None, "NoteOT": ""},
            "Reason2": {"GroupReason": None, "DetailReason": None, "NoteOT": ""},
            "Reason3": {"GroupReason": None, "DetailReason": None, "NoteOT": ""},
        }

        for date in dates:
            payload = {**base_payload, "From": f"{date}.000Z", "To": f"{date}.000Z"}
            _request(
                "POST",
                EZ_APIS["ot"],
                error="EZ did not accept this overtime request.",
                token=token,
                json=payload,
                timeout=15,
            )

    def download_salary_pdf(
        self, token: str, date: str | None = None
    ) -> Tuple[str, bytes]:
        if not date:
            date = datetime.now(timezone.utc).strftime("%Y-%m")
        salary_info = _data(
            _request(
                "GET",
                EZ_APIS["salary_info"],
                error=f"Couldn't load the payslip for {date}.",
                token=token,
                params={"monthYear": date},
                timeout=20,
            ),
            dict,
        )
        if not salary_info or not salary_info.get("Path"):
            raise EzException(f"No payslip is available for {date}.")
        if not isinstance(salary_info["Path"], str):
            raise EzUnavailableException(UNREADABLE)
        failed = f"Couldn't download the payslip for {date}."
        try:
            response = _request(
                "GET", salary_info["Path"], error=failed, token=token, timeout=30
            )
        except EzUnauthorizedException as exc:
            # The session was accepted a moment ago, so only the file was refused.
            raise EzException(failed) from exc
        filename = f"salary_{date}.pdf"
        return filename, response.content

    def get_all_tickets(
        self,
        token: str,
        ticket_status: str = TicketStatus.Pending.name,
        page_size=100,
    ) -> list[dict]:
        """Fetch tickets with the given status."""
        response = _request(
            "GET",
            EZ_APIS["tickets"],
            error="Couldn't load your requests from EZ.",
            token=token,
            params={"type": ticket_status, "pagingID": 0, "pageSize": page_size},
            timeout=15,
        )
        tickets = _data(response, list) or []
        if not all(isinstance(ticket, dict) and ticket.get("Ticket") for ticket in tickets):
            raise EzUnavailableException(UNREADABLE)
        return tickets

    def get_calendar_data(
        self,
        token: str,
        employee_atid: str,
        from_date: str,
        to_date: str,
        language: str = "vi",
    ) -> list[dict]:
        response = _request(
            "GET",
            EZ_APIS["calendar"],
            error="Couldn't load your timecard from EZ.",
            token=token,
            params={
                "employeeAtid": employee_atid,
                "fromDate": from_date,
                "toDate": to_date,
                "language": language,
            },
            timeout=15,
        )
        return _json(response)

    def reject_ticket_by_id(self, token: str, ticket_id: int) -> None:
        payload = {
            "TicketID": ticket_id,
            "Reason": "Cancel",
            "Status": "Cancel",
        }

        _request(
            "POST",
            EZ_APIS["reject_ticket"],
            error=f"EZ did not cancel request {ticket_id}.",
            token=token,
            json=payload,
            timeout=15,
        )
