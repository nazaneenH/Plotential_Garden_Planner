from garden.geometry import get_polygon_edges
from shapely.geometry import Polygon as ShapelyPolygon
from shapely.geometry import Point as ShapelyPoint
from garden.models import Polygon
from garden.models import Garden
from garden.models import Crop
from garden.models import Plant

from garden.geometry import point_inside_polygon
from garden.geometry import point_overlaps_obstacle

from garden.geometry import clearance_in_garden
from garden.geometry import clearance_overlaps_obstacles
from garden.geometry import valid_plant_placement

from garden.geometry import plant_distances
from garden.geometry import valid_plant_spacing

from garden.geometry import valid_layout_spacing
from garden.geometry import valid_layout

garden_vertices = [
    (0,0), 
    (600, 0),
    (600, 400),
    (350, 400),
    (350, 250),
    (0, 250)
]

garden_boundary = Polygon(garden_vertices)
print (garden_boundary.vertices)

shapely_boundary = ShapelyPolygon(garden_boundary.vertices)
point = ShapelyPoint((0,100))
print(shapely_boundary.contains(point))

garden_edges = get_polygon_edges(garden_boundary.vertices)


obstacle_vertices = [(260, 70),
                     (340, 70),
                     (340, 170),
                     (260, 170)]
obstacle = Polygon(obstacle_vertices)

garden = Garden(garden_boundary, [obstacle])
empty_garden = Garden(garden_boundary, [])


print(point_inside_polygon(garden.boundary, (0, 100)))

print(point_overlaps_obstacle(empty_garden, (290, 80)))


def plant_producer(crop, quantity):
    if quantity <= 0:
        raise ValueError("Quantity cannot be zero or a negative")
    collection = []
    for i in range (0, quantity):
        collection.append(Plant(crop))
    return collection

tomato = Crop("Tomato", 60)
lettuce = Crop("Lettuce", 30)
carrot = Crop("Carrot", 10)


plant1 = Plant(tomato, (80,80))
plant2 = Plant(tomato, (160, 80))
plant3 = Plant(lettuce, (390, 80))
plant4 = Plant(lettuce, (430, 80))
plant5 = Plant(lettuce, (470, 80))
plant6 = Plant(carrot, (390, 300))
plant7 = Plant(carrot, (410, 300))
plant8 = Plant(carrot, (430, 300))

plants = [plant1, plant2, plant3, plant4, plant5, plant6, plant7, plant8]
print(valid_layout(garden, plants))
