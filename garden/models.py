from dataclasses import dataclass

@dataclass
class Polygon:
    vertices: list[tuple[int, int]] #polygon coordinate tuple

@dataclass
class Garden:
    boundary: Polygon #outer boundary of the garden
    obstacles: list[Polygon] 

#shared crop properties
@dataclass
class Crop:
    name: str
    spacing: int

#individual plant positions
@dataclass
class Plant:
    crop: Crop
    position: tuple[int, int] | None = None

