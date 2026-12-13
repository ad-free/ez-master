from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class LoginRequest(BaseModel):
    username: str = Field(..., description="Your username")
    password: str = Field(..., description="Your password")


class ProfileResponse(BaseModel):
    model_config = ConfigDict(coerce_numbers_to_str=True)

    ID: str
    Email: str | None = None
    LastName: str | None = None
    FirstName: str | None = None
    ChucVu: str | None = None
    ChucDanh: str | None = None
    PhongBan: str | None = None


class LoginResponse(BaseModel):
    token: str


class SalaryDownloadRequest(LoginRequest):
    date: Optional[str] = Field(None, description="Salary month YYYY-MM")


