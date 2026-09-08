from pydantic import BaseModel, Field


class RagSearchRequest(BaseModel):
    question: str = Field(..., min_length=1, examples=["컴퓨터공학과 건물 어디야?"])


class RagSearchResponse(BaseModel):
    answer: str
    sources: list[str]


class VisionBuildingRequest(BaseModel):
    image_base64: str = Field(..., description="JPEG/PNG base64 (data URI prefix 제외)")


class VisionBuildingResponse(BaseModel):
    building_hint: str


class EmbeddingSyncRequest(BaseModel):
    campus_id: int = 1
    title: str
    content: str
    source_type: str = "manual"
