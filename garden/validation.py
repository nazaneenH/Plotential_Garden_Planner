from garden.models import Crop

def valid_crop_spacing(crop):
    if type(crop.spacing) is not int:
        return False
    if crop.spacing <= 0:
        return False
    return True

def valid_coordinate(position):
    if type(position) is not tuple:
        return False
    if len(position) != 2:
        return False
    if type(position[0]) is not int or type(position[1]) is not int:
        return False
    return True

def valid_polygon_coordinates(polygon):
    for vertex in polygon.vertices:
        if not valid_coordinate(vertex):
            return False
    return True

def valid_crop_quantity(quantity):
    if type(quantity) is not int:
        return False
    if quantity <= 0:
        return False
    return True