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