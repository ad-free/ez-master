from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from fastapi.security import HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse

from app.clients.ez import EzClient


from app.routers.common import security, get_ez_bearer_token


router = APIRouter(prefix="", tags=["salary"])


@router.post("/salary/download")
def salary_download(
    date: str | None = Query(None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    request: Request = None,
):
    """Download the salary PDF for a given month.

    Authentication:
    - Use HTTP Bearer in the Authorization header or login first to set the ez_token cookie.

    Parameters:
    - date: Optional YYYY-MM; defaults to current month (UTC)

    Returns:
    - application/pdf stream with a suggested filename like `salary_YYYY-MM.pdf`

    Errors:
    - 400: EZ API rejection or data not available
    """
    client = EzClient()
    token = get_ez_bearer_token(credentials, request)
    filename, content = client.download_salary_pdf(token, date)
    return StreamingResponse(
        iter([content]),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Content-Type": "application/pdf",
        },
    )


