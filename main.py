from garden.geometry import get_polygon_edges

garden_vertices = [
    (0,0), 
    (600, 0),
    (600, 400),
    (350, 400),
    (350, 250),
    (0, 250)
]

garden_edges = get_polygon_edges(garden_vertices)
for edge in garden_edges:
    print(edge)