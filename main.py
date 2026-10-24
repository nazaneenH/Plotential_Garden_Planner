from garden.geometry import get_polygon_edges
from garden.models import Polygon
from garden.models import Garden
from garden.models import Crop
from garden.models import Plant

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

garden_edges = get_polygon_edges(garden_boundary.vertices)
for edge in garden_edges:
    print(edge)

obstacle_vertices = [(260, 70),
                     (340, 70),
                     (340, 170),
                     (260, 170)]
obstacle = Polygon(obstacle_vertices)

garden = Garden(garden_boundary, [obstacle])
print (garden.boundary.vertices)
print (garden.obstacles)

#testing no obstacles
empty_garden = Garden(garden_boundary, [])
print(empty_garden.obstacles)

#testing crop and plant
#adding tomato plants
tomato = Crop("Tomato", 60)
tomato1 = Plant(tomato, (80,80))
tomato2 = Plant(tomato, (160, 80))

print(tomato1.crop.spacing, tomato1.position)
print(tomato2.crop.spacing, tomato2.position)

plants = [tomato1, tomato2]
print (len(plants))

#adding lettuce plants
lettuce = Crop("Lettuce", 30)
lettuce1 = Plant(lettuce, (390, 80))
lettuce2 = Plant(lettuce, (430, 80))
lettuce3 = Plant(lettuce, (470, 80))

plants.append(lettuce1)
plants.append(lettuce2)
plants.append(lettuce3)
print(len(plants))


#adding carrot plants
carrot = Crop("Carrot", 10)
carrot1 = Plant(carrot, (390,300))
carrot2 = Plant(carrot, (410, 300))
carrot3 = Plant(carrot, (430, 300))

plants.append(carrot1)
plants.append(carrot2)
plants.append(carrot3)
print(len(plants))

for plant in plants:
    print(plant.crop.name, plant.position)

