import unittest

from garden.models import Crop, Plant
from garden.models import Garden, Polygon
from garden.geometry import valid_plant_spacing
from garden.geometry import valid_layout_spacing
from garden.geometry import clearance_in_garden
from garden.geometry import clearance_overlaps_obstacles
from garden.geometry import valid_plant_placement
from garden.geometry import valid_layout
from garden.geometry import valid_polygon
from garden.geometry import valid_obstacle
from garden.geometry import valid_garden

class TestPlantSpacing(unittest.TestCase):
    def setUp(self):
        tomato = Crop("Tomato", 60)
        
        self.tomato1 = Plant(tomato, (80, 80))
        self.tomato2 = Plant(tomato)
    def test_valid_spacing(self):
        
        self.tomato2.position = (160, 80)

        self.assertTrue(valid_plant_spacing(self.tomato1, self.tomato2))

    def test_invalid_spacing(self):
        self.tomato2.position = (120, 80)
        
        self.assertFalse(valid_plant_spacing(self.tomato1, self.tomato2))

    def test_exact_boundary_spacing(self):
        self.tomato2.position = (140, 80)

        self.assertTrue(valid_plant_spacing(self.tomato1, self.tomato2))

    def test_different_crop_spacing(self):
        lettuce = Crop("Lettuce", 30)
        lettuce1 = Plant(lettuce, (120, 80))

        self.assertFalse(valid_plant_spacing(self.tomato1, lettuce1))

    def test_missing_position(self):
        self.assertFalse(valid_plant_spacing(self.tomato1, self.tomato2))

class TestLayoutSpacing(unittest.TestCase):
    def setUp(self):
        tomato = Crop("Tomato", 60)
        
        tomato1 = Plant(tomato, (80, 80))
        tomato2 = Plant(tomato, (160, 80))
        tomato3 = Plant(tomato, (240, 80))

        self.plants = [tomato1, tomato2, tomato3]

    def test_valid_layout_spacing(self):
        self.assertTrue(valid_layout_spacing(self.plants))

    def test_invalid_layout_spacing(self):
        self.plants[2].position = (190, 80)   

        self.assertFalse(valid_layout_spacing(self.plants))

class TestGardenClearance(unittest.TestCase):
    def setUp(self):
        boundary = Polygon([(0, 0), (600, 0), (600, 400), (350, 400), (350, 250), (0, 250)])
        self.garden = Garden(boundary, [])

        tomato = Crop("Tomato", 60)
        self.tomato1  = Plant(tomato)
        
    def test_clearance_in_garden(self):
        self.tomato1.position = (80,80)

        self.assertTrue(clearance_in_garden(self.garden, self.tomato1))

    def test_clearance_outside_garden(self):
        self.tomato1.position = (10, 100)

        self.assertFalse(clearance_in_garden(self.garden, self.tomato1))

    def test_clearance_touches_boundary(self):
        self.tomato1.position = (30, 100)

        self.assertTrue(clearance_in_garden(self.garden, self.tomato1))

class TestObstacleClearance(unittest.TestCase):
    def setUp(self):
        boundary = Polygon([(0, 0), (600, 0), (600, 400), (350, 400), (350, 250), (0, 250)])
        obstacle = Polygon([(260, 70), (340, 70), (340, 170), (260, 170)])
        self.garden = Garden(boundary, [obstacle])

        tomato = Crop("Tomato", 60)
        self.tomato1 = Plant(tomato)

    def test_clearance_overlaps_obstacle(self):
        self.tomato1.position = (240, 120)

        self.assertTrue(clearance_overlaps_obstacles(self.garden, self.tomato1))

    def test_clearance_does_not_overlap_obstacle(self):
        self.tomato1.position = (80, 80)

        self.assertFalse(clearance_overlaps_obstacles(self.garden,self.tomato1))

    def test_clearance_touches_obstacle(self):
        self.tomato1.position = (230, 120)

        self.assertFalse(clearance_overlaps_obstacles(self.garden,self.tomato1))

class TestPlantPlacement(unittest.TestCase):
    def setUp(self):
        boundary = Polygon([(0, 0), (600, 0), (600, 400), (350, 400), (350, 250), (0, 250)])
        obstacle = Polygon([(260, 70), (340, 70), (340, 170), (260, 170)])
        self.garden = Garden(boundary, [obstacle])


        tomato = Crop("Tomato", 60)
        self.tomato1 = Plant(tomato)
    def test_valid_plant_placement(self):
        
        self.tomato1.position = (80, 80)

        self.assertTrue(valid_plant_placement(self.garden,self.tomato1))

    def test_invalid_plant_placement(self):
        self.tomato1.position = (250, 80)

        self.assertFalse(valid_plant_placement(self.garden,self.tomato1))

    def test_plant_placement_outside_boundary(self):
        self.tomato1.position = (10, 100)

        self.assertFalse(valid_plant_placement(self.garden,self.tomato1))

    def test_plant_placement_missing_position(self):

        self.assertFalse(valid_plant_placement(self.garden,self.tomato1))

    def test_invalid_plant_coordinate(self):
        self.tomato1.position = (80.5, 100)

        self.assertFalse(valid_plant_placement(self.garden, self.tomato1))

    def test_invalid_crop_spacing_placement(self):
        self.tomato1.position = (80, 80)
        self.tomato1.crop.spacing = -30

        self.assertFalse(valid_plant_placement(self.garden, self.tomato1))

class TestValidLayout(unittest.TestCase):
    def setUp(self):
        boundary = Polygon([(0, 0), (600, 0), (600, 400), (350, 400), (350, 250), (0, 250)])
        obstacle = Polygon([(260, 70), (340, 70), (340, 170), (260, 170)])

        self.garden = Garden(boundary, [obstacle])

        tomato = Crop("Tomato", 60)
        lettuce = Crop("Lettuce", 30)
        carrot = Crop("Carrot", 10)


        tomato1  = Plant(tomato, (80, 80))
        tomato2  = Plant(tomato, (160, 80))
        lettuce1  = Plant(lettuce, (390, 80))
        lettuce2  = Plant(lettuce, (430, 80))
        lettuce3  = Plant(lettuce, (470, 80))
        carrot1  = Plant(carrot, (390, 300))
        carrot2  = Plant(carrot, (410, 300))
        carrot3  = Plant(carrot, (430, 300))

        self.plants = [tomato1, tomato2, lettuce1, lettuce2, lettuce3, carrot1, carrot2, carrot3]

    def test_valid_complete_layout(self):
        self.assertTrue(valid_layout(self.garden, self.plants))

    def test_invalid_complete_layout(self):
        self.plants[1].position = (250, 190)

        self.assertFalse(valid_layout(self.garden, self.plants))

    def test_invalid_complete_layout_spacing(self):
        self.plants[1].position = (120,80)
        self.assertFalse(valid_layout(self.garden, self.plants))

    def test_empty_layout(self):
        plants = []

        self.assertFalse(valid_layout(self.garden, plants))

    def test_complete_layout_invalid_rop_spacing(self):
        self.plants[0].crop.spacing = -30

        self.assertFalse(valid_layout(self.garden, self.plants))
        
class TestPolygonValidation(unittest.TestCase):
    def test_valid_polygon(self):
        polygon = Polygon([(0, 0), (600, 0), (600, 400), (350, 400), (350, 250), (0, 250)])

        self.assertTrue(valid_polygon(polygon))

    def test_self_intersecting_polygon(self):
        polygon = Polygon([(0, 0), (100, 100), (0, 100), (100, 0)])

        self.assertFalse(valid_polygon(polygon))

    def test_not_enough_vertices(self):
        polygon = Polygon([(0,0), (100,0)])

        self.assertFalse(valid_polygon(polygon))

    def test_zero_area_polygon(self):
        polygon = Polygon([(0,0), (100,0), (200, 0)])

        self.assertFalse(valid_polygon(polygon))

    def test_polygon_invalid_coordinate(self):
        polygon = Polygon([(0, 0),(600, 0),(600, 400),(350.5, 400),(350, 250),(0, 250)])

        self.assertFalse(valid_polygon(polygon))

class TestObstacleValidation(unittest.TestCase):
    def setUp(self):
        boundary = Polygon([(0,0), (600,0), (600,400), (350,400), (350, 250), (0,250)])
        self.obstacle = Polygon([(260,70), (340, 70), (340,170), (260,170)])
        
        self.garden = Garden(boundary, [self.obstacle])
    def test_valid_obstacle(self):
        self.assertTrue(valid_obstacle(self.garden, self.obstacle))

    def test_obstacle_outside_garden(self):
        self.obstacle.vertices = [(550, 100), (650, 100), (650, 200), (550, 200)]
        self.assertFalse(valid_obstacle(self.garden, self.obstacle))

    def test_obstacle_half_crosses_boundary(self):
        self.obstacle.vertices = [(100, 200), (400, 350), (400, 200)]
        self.assertFalse(valid_obstacle(self.garden, self.obstacle))

class TestGardenValidation(unittest.TestCase):
    def setUp(self):
        boundary = Polygon([(0,0), (600,0), (600,400), (350,400), (350, 250), (0,250)])
        self.obstacle1 = Polygon([])
        self.obstacle2 = Polygon([])

        self.garden = Garden(boundary, [self.obstacle1, self.obstacle2])

    def test_valid_garden_multiple_obstacles(self):
        self.obstacle1.vertices = [(260,70), (340,70), (340,170), (260,170)]
        self.obstacle2.vertices=[(400,260), (460,260), (460,320), (400,320)]

        self.assertTrue(valid_garden(self.garden))

    def test_garden_woith_invalid_obstacle(self):
        self.obstacle1.vertices=[(260,70), (340,70), (340,170), (260,170)]
        self.obstacle2.vertices=[(550,100), (650,100), (650,200), (550,200)]

        self.assertFalse(valid_garden(self.garden))

    def test_garden_invalid_boundary(self):
        self.garden.boundary.vertices = [(0,0), (600, 400), (0, 400), (600, 0)]
        self.garden.obstacles = []

        self.assertFalse(valid_garden(self.garden))

    def test_garden_no_obstacles(self):
        self.garden.obstacles = []

        self.assertTrue(valid_garden(self.garden))

    def test_garden_overlapping_obstacles(self): 
        self.obstacle1.vertices = [(260,70), (340,70), (340,170), (260,170)]
        self.obstacle2.vertices = [(300,100), (380,100), (380,200), (300,200)]

        self.assertFalse(valid_garden(self.garden))

    def test_garden_obstacles_touching_edges(self):
        self.obstacle1.vertices = [(260,70), (340,70), (340,170), (260,170)]
        self.obstacle2.vertices = [(340,100), (420,100), (420,200), (340,200)]

        self.assertTrue(valid_garden(self.garden))

    def test_garden_obstacles_touching_corners(self):
        self.obstacle1.vertices = [(260,70), (340,70), (340,170), (260,170)]  
        self.obstacle2.vertices = [(340,170), (420,170), (420,240), (340,240)] 

        self.assertTrue(valid_garden(self.garden)) 

    def test_garden_nested_obstacles(self):
        self.obstacle1.vertices = [(250,60), (450,60), (450,220), (250,220)]
        self.obstacle2.vertices = [(300,100), (350,100), (350,150), (300,150)]

        self.assertFalse(valid_garden(self.garden))