import plotly.graph_objects as go

def plot_garden(garden, plants):
    fig = go.Figure()
    vertices = garden.boundary.vertices
    x= []
    y = []
    for vertex in vertices:
        x.append(vertex[0])
        y.append(vertex[1])

    x.append(x[0])
    y.append(y[0])

    fig.add_trace(go.Scatter(x=x, y=y, mode="lines"))    

    
    for obs in garden.obstacles:
        ox = []
        oy = []

        for vertex in obs.vertices:
            ox.append(vertex[0])
            oy.append(vertex[1])

        ox.append(ox[0])
        oy.append(oy[0])
        fig.add_trace(go.Scatter(x=ox, y=oy,mode="lines"))


    crop_colours = {"Tomato": "red",
                    "Lettuce": "green",
                    "Carrot": "orange"}
    
    crop_points = {}
    for plant in plants:
        if plant.position is None:
            continue

        crop_name = plant.crop.name
        centre_x = plant.position[0]
        centre_y = plant.position[1]

        if crop_name not in crop_points:
            crop_points[crop_name] = {"x": [], "y": []} 

        crop_points[crop_name]["x"].append(centre_x)
        crop_points[crop_name]["y"].append(centre_y)

        radius = plant.crop.spacing / 2
        x0 = centre_x - radius
        y0 = centre_y - radius
        x1 = centre_x + radius
        y1 = centre_y + radius

        fig.add_shape(type="circle", x0 = x0, y0= y0, x1 = x1, y1= y1, line_color=crop_colours[crop_name], fillcolor=crop_colours[crop_name], opacity=0.2)

    for crop_name, coordinates in crop_points.items():
        fig.add_trace(go.Scatter(x=coordinates["x"], y=coordinates["y"], mode="markers", name=crop_name, marker_color=crop_colours[crop_name]))

    fig.update_yaxes(scaleanchor="x", scaleratio=1)
    fig.update_layout(title="Garden Layout Prototype",
                      xaxis_title="x (cm)",
                      yaxis_title="y (cm)")
    fig.show()

