from pydantic import BaseModel, EmailStr, Field


class SignUpRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=16)
    new_password: str = Field(min_length=8, max_length=128)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class StartInterviewRequest(BaseModel):
    category: str = "Technical"
    role: str = "Software Engineer"
    experience_level: str = "Intermediate"
    difficulty: str = "Medium"
    question_count: int = Field(default=5, ge=1, le=10)
    duration_minutes: int = Field(default=30, ge=5, le=120)
    use_resume: bool = False


class SubmitAnswerRequest(BaseModel):
    question_index: int = Field(ge=0)
    answer_text: str = Field(min_length=1, max_length=20_000)
    duration_seconds: float = Field(default=60.0, ge=1.0)
    pause_count: int = Field(default=0, ge=0)
    longest_pause_seconds: float = Field(default=0.0, ge=0.0)
    idempotency_key: str | None = Field(default=None, max_length=128)


class SettingsUpdateRequest(BaseModel):
    name: str | None = None
    target_role: str | None = None
    ai_pace: str | None = None
    email_notifications: bool | None = None
    weekly_digest: bool | None = None
    retain_audio: bool | None = None
    theme: str | None = None


class DeleteAccountRequest(BaseModel):
    password: str = Field(min_length=1)


class LiveKitTokenRequest(BaseModel):
    session_id: str = Field(min_length=8, max_length=64)


class LiveKitTokenResponse(BaseModel):
    url: str
    token: str
    room_name: str
    identity: str
    expires_at: str
    ttl_seconds: int
