import unittest

from garden.models import Crop
from garden.models import Polygon
from garden.validation import valid_crop_spacing
from garden.validation import valid_coordinate
from garden.validation import valid_polygon_coordinates
from main import plant_producer

class TestCropSpacingValidation(unittest.TestCase):
    def test_valid_crop_spacing(self):
        tomato = Crop("Tomato", 60)

        self.assertTrue(valid_crop_spacing(tomato))

    def test_zero_crop_spacing(self):
        tomato = Crop("Tomato", 0)

        self.assertFalse(valid_crop_spacing(tomato))

    def test_negative_crop_spacing(self):
        tomato = Crop("Tomato", -30)
        
        self.assertFalse(valid_crop_spacing(tomato))

    def test_float_crop_spacing(self):
        tomato = Crop("Tomato", 25.5)

        self.assertFalse(valid_crop_spacing(tomato))

    def test_string_crop_spacing(self):
        tomato = Crop("Tomato", "60")

        self.assertFalse(valid_crop_spacing(tomato))

    def test_boolean_crop_spacing(self):
        tomato = Crop("Tomato", True)

        self.assertFalse(valid_crop_spacing(tomato))

class TestCoordinateValidation(unittest.TestCase):
    def test_valid_coordinate(self):
        position = (80, 100)

        self.assertTrue(valid_coordinate(position))

    def test_float_x_coordinate(self):
        position = (80.5, 100)

        self.assertFalse(valid_coordinate(position))
    
    def test_float_y_coordinate(self):
        position = (80, 100.50)

        self.assertFalse(valid_coordinate(position))

    def test_string_coordinate(self):
        position = ("80", 100)

        self.assertFalse(valid_coordinate(position))

    def test_boolean_coordinates(self):
        position = (80, True)

        self.assertFalse(valid_coordinate(position))

    def test_missing_coordinate(self):
        position = (80,)

        self.assertFalse(valid_coordinate(position))

    def test_list_coordinate(self):
        position = [80, 100]

        self.assertFalse(valid_coordinate(position))

    def valid_polygon_coordinates(polygon):
        for vertex in polygon.vertices:
            if valid_coordinate(vertex) == False:
                return False
        return True

class TestPolygonCoordinateValidation(unittest.TestCase):
    def test_valid_polygon_coordinates(self):
        garden = Polygon([(0, 0), (600, 0), (600, 400), (350, 400), (350, 250), (0, 250)])

        self.assertTrue(valid_polygon_coordinates(garden))

    def test_polygon_with_invalid_coordinates(self):
        garden = Polygon([(0, 0), (600, 0), (600, 400), (350.5, 400), (350, 250), (0, 250)])

        self.assertFalse(valid_polygon_coordinates(garden))


class TestPlantProducer(unittest.TestCase):
    def test_plant_producer_invalid_quantity(self):
        tomato = Crop("Tomato", 60)
        with self.assertRaises(ValueError):
            plant_producer(tomato, -3)

    def test_plant_producer_valid_quantity(self):
        tomato = Crop("Tomato", 60)
        plants = plant_producer(tomato, 3)

        self.assertEqual(len(plants),3)