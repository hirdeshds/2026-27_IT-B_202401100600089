from contextvars import ContextVar
import logging
import re

request_id_ctx: ContextVar[str] = ContextVar("request_id", default="-")

_SENSITIVE_PATTERN = re.compile(
    r"(password|token|authorization|cohere_api_key|resend_api_key|brevo_api_key|secret|smtp_password)\s*[=:]\s*\S+",
    re.IGNORECASE,
)


class RequestContextFilter(logging.Filter):
    """Injects correlation request_id and redacts accidental secret patterns from logs."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_ctx.get("-")
        if isinstance(record.msg, str):
            record.msg = _SENSITIVE_PATTERN.sub(r"\1=[REDACTED]", record.msg)
        return True


def configure_logging(level: int = logging.INFO) -> None:
    root = logging.getLogger()
    if not root.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter(
            "%(asctime)s level=%(levelname)s logger=%(name)s request_id=%(request_id)s msg=%(message)s"
        )
        handler.setFormatter(formatter)
        handler.addFilter(RequestContextFilter())
        root.addHandler(handler)
    else:
        for h in root.handlers:
            if not any(isinstance(f, RequestContextFilter) for f in h.filters):
                h.addFilter(RequestContextFilter())
    root.setLevel(level)
