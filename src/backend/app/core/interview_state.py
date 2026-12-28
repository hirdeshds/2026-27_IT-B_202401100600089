from enum import Enum
from fastapi import HTTPException, status


class InterviewStatus(str, Enum):
    CREATED = "CREATED"
    IN_PROGRESS = "IN_PROGRESS"
    EVALUATING = "EVALUATING"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"
    EXPIRED = "EXPIRED"
    FAILED = "FAILED"


VALID_TRANSITIONS: dict[InterviewStatus, set[InterviewStatus]] = {
    InterviewStatus.CREATED: {
        InterviewStatus.IN_PROGRESS,
        InterviewStatus.CANCELLED,
        InterviewStatus.EXPIRED,
    },
    InterviewStatus.IN_PROGRESS: {
        InterviewStatus.EVALUATING,
        InterviewStatus.CANCELLED,
        InterviewStatus.EXPIRED,
    },
    InterviewStatus.EVALUATING: {
        InterviewStatus.COMPLETED,
        InterviewStatus.IN_PROGRESS,
        InterviewStatus.FAILED,
    },
    InterviewStatus.FAILED: {
        InterviewStatus.EVALUATING,
        InterviewStatus.CANCELLED,
    },
    InterviewStatus.COMPLETED: set(),
    InterviewStatus.CANCELLED: set(),
    InterviewStatus.EXPIRED: set(),
}

LEGACY_STATUS_MAP: dict[str, InterviewStatus] = {
    "In Progress": InterviewStatus.IN_PROGRESS,
    "Completed": InterviewStatus.COMPLETED,
}


def normalize_status(raw_status: str | None) -> InterviewStatus:
    if not raw_status:
        return InterviewStatus.CREATED
    if raw_status in LEGACY_STATUS_MAP:
        return LEGACY_STATUS_MAP[raw_status]
    try:
        return InterviewStatus(raw_status)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Unknown interview state: {raw_status}",
        ) from exc


def can_transition(current: InterviewStatus, target: InterviewStatus) -> bool:
    return target in VALID_TRANSITIONS.get(current, set())


def assert_valid_transition(
    raw_current: str | None,
    target: InterviewStatus,
) -> InterviewStatus:
    current = normalize_status(raw_current)
    if not can_transition(current, target):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot transition interview from {current.value} to {target.value}.",
        )
    return current
