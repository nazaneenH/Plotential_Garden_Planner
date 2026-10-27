import math
from shapely.geometry import Point as ShapelyPoint
from shapely.geometry import Polygon as ShapelyPolygon


#stores the polygon edges as a list of pairs of tuples looped
def get_polygon_edges(vertices):
    edges = []
    if (len(vertices)) >= 3:
        for i in range (0, len(vertices)):
            start = vertices[i]
            end = vertices[(i+1) % len(vertices)]
            edge = (start, end)
            edges.append(edge)
    else:
        print("Not enough points provided to form a polygon")

    return edges

def point_inside_polygon(polygon, position):
    boundary = ShapelyPolygon(polygon.vertices)
    point = ShapelyPoint(position)

    return boundary.contains(point)

#checks obstacles boundary
def point_overlaps_obstacle(garden, position):
    point = ShapelyPoint(position)

    for obstacle in garden.obstacles:
        pObstacle = ShapelyPolygon(obstacle.vertices)

        if pObstacle.covers(point):
            return True
        
    return False

#checks point is in the garden and not overlapping an obstacle
def is_valid_position(garden, position):
    inside = point_inside_polygon(garden.boundary, position)
    overlaps = point_overlaps_obstacle(garden, position)

    return inside and not overlaps 

#checks if a plants clearance circle is inside the garden boundary
def clearance_in_garden(garden, plant):
    if plant.position is None:
        return False
    
    point = ShapelyPoint(plant.position)
    boundary = ShapelyPolygon(garden.boundary.vertices)
    clearance_radius = plant.crop.spacing/2
    circle = point.buffer(clearance_radius)

    return (boundary.covers(circle))

#checks if a plants clearance circle overlaps the garden obstacles
def clearance_overlaps_obstacles(garden, plant):
    if plant.position is None:
        raise ValueError("Can't check clearance with no plant position")
    
    point = ShapelyPoint(plant.position)

    radius = plant.crop.spacing/2
    circle = point.buffer(radius)

    for obstacle in garden.obstacles:
        pObstacle = ShapelyPolygon(obstacle.vertices)
        if pObstacle.intersects(circle):
            return True
    return False

#checks if plant clearance circle is in garden boundary and not overlapping with obstacles
def valid_plant_placement(garden, plant):
    if plant.position is None:
        return False

    return (clearance_in_garden(garden, plant) and not clearance_overlaps_obstacles(garden, plant))

#gets the distance between two plant positions
def plant_distances(plant1, plant2):
    position1 = plant1.position
    position2 = plant2.position

    distance = math.dist(position1, position2)
    return distance

def valid_plant_spacing(plant1, plant2):
    if plant1.position is None or plant2.position is None:
        return False
    
    distance = plant_distances(plant1, plant2)
    radius1 = plant1.crop.spacing/2
    radius2 = plant2.crop.spacing/2

    minimumSpacing = radius1 + radius2
    
    return distance >= minimumSpacing

def valid_layout_spacing(plants):
    for i in range(len(plants)):
        for j in range (i + 1, len(plants)):
            if not valid_plant_spacing(plants[i], plants[j]):
                return False

    return True

def valid_layout(garden, plants):
    if len(plants) <= 0:
        return False
    for plant in plants:
        if not valid_plant_placement(garden, plant):
            return False
    
    return valid_layout_spacing(plants)
