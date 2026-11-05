from garden.models import Garden, Polygon, Plant, Crop
from garden.visualisation import plot_garden

boundary = Polygon([(0,0), (600, 0), (600,400), (350, 400), (350, 250), (0, 250)])
obstacle = Polygon([(260, 70), (340, 70), (340, 170), (260, 170)])

tomato = Crop("Tomato", 60)
lettuce = Crop("Lettuce", 30)
carrot = Crop("Carrot", 10)

tomato1 = Plant(tomato, (80,80))
tomato2 = Plant(tomato, (160, 80))
lettuce1 = Plant(lettuce, (390, 80))
lettuce2 = Plant(lettuce, (430,80))
lettuce3 = Plant(lettuce, (470, 80))
carrot1 = Plant(carrot, (390, 300))
carrot2 = Plant(carrot, (410, 300))
carrot3 = Plant(carrot, (430, 300))

plants = [tomato1, tomato2, lettuce1, lettuce2, lettuce3, carrot1, carrot2, carrot3]

garden = Garden(boundary, [obstacle])
plot_garden(garden, plants)
