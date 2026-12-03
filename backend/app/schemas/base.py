from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True, # Позволяет создавать объекты в коде по snake_case-именам
        from_attributes=True # Позволяет напрямую передавать ORM-модели SQLAlchemy
    )