class EzException(Exception):
    """EZ refused the request. The message is shown to the user, so never put raw EZ output in it."""

    status_code = 400


class EzUnauthorizedException(EzException):
    """The EZ session is missing, invalid or expired, or the sign-in was refused."""

    status_code = 401


class EzUnavailableException(EzException):
    """EZ failed on its side. For a registration, EZ may still have accepted it."""

    status_code = 502


class EzTimeoutException(EzUnavailableException):
    """EZ could not be reached or did not answer in time."""

    status_code = 504
