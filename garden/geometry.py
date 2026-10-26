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

def is_valid_position(garden, position):
    inside = point_inside_polygon(garden.boundary, position)
    overlaps = point_overlaps_obstacle(garden, position)

    return inside and not overlaps