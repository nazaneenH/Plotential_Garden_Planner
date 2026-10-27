import unittest

from garden.models import Crop, Plant
from garden.geometry import valid_plant_spacing

class TestPlantSpacing(unittest.TestCase):
    def test_valid_spacing(self):
        tomato = Crop("Tomato", 60)

        tomato1 = Plant(tomato, (80, 80))
        tomato2 = Plant(tomato, (160, 80))

        self.assertTrue(valid_plant_spacing(tomato1, tomato2))

    def test_invalid_spacing(self):
        tomato = Crop("Tomato", 60)
        
        tomato1 = Plant(tomato, (80, 80))
        tomato2 = Plant(tomato, (120, 80))
        
        self.assertFalse(valid_plant_spacing(tomato1, tomato2))

    def test_exact_boundary_spacing(self):
        tomato = Crop("Tomato", 60)
                
        tomato1 = Plant(tomato, (80, 80))
        tomato2 = Plant(tomato, (140, 80))

        self.assertTrue(valid_plant_spacing(tomato1, tomato2))