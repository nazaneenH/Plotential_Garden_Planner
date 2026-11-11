export const GEOMETRY_EPSILON = 1e-9
export const VISUAL_OVERLAP_TOLERANCE = 4

//used to check point c's orientation given edge a->b
export function orientation(a, b, c){
    const result = ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))
    return result
}


export function orientationSign(a, b, c){
    const lengthAB = Math.hypot(b.x -a.x, b.y - a.y)
    if (lengthAB === 0){
        return 0
    }

    const signedPerpDistance = orientation(a,b,c) / lengthAB
    if (signedPerpDistance > GEOMETRY_EPSILON){
        return 1
    }
    if (signedPerpDistance < -GEOMETRY_EPSILON){
        return -1
    }
    return 0
}


export function isCollinear(a,b,c){
    const lengthAB = Math.hypot(b.x - a.x, b.y - a.y)
    if (lengthAB === 0){
        return false
    }

    const perpendicularDistance = Math.abs(orientation(a, b, c))/lengthAB
    
    return perpendicularDistance <= GEOMETRY_EPSILON
}


export function isPointOnSegment(a, b, p){
    if (isCollinear(a, b, p)){
        if (p.x >= Math.min(a.x, b.x) - GEOMETRY_EPSILON && 
            p.x <= Math.max(a.x, b.x) + GEOMETRY_EPSILON && 
            p.y >= Math.min(a.y, b.y) - GEOMETRY_EPSILON && 
            p.y <= Math.max(a.y, b.y) + GEOMETRY_EPSILON){
            return true
        }
    }
    return false
}


export function segmentsIntersect(a, b, c, d){
    const o1 = orientationSign(a,b,c)
    const o2 = orientationSign(a,b,d)
    const o3 = orientationSign(c,d,a)
    const o4 = orientationSign(c,d,b)

    if (o1 * o2 < 0 && o3 * o4 < 0){
        return true
    }
    if (isPointOnSegment(a,b,c) ||
        isPointOnSegment(a,b,d) ||
        isPointOnSegment(c,d,a) ||
        isPointOnSegment(c,d,b)){
        return true
    }
    return false
}


export function adjacentEdgesOverlap(a,b,c, tolerance = VISUAL_OVERLAP_TOLERANCE){
    const dotProduct = ((a.x-b.x)*(c.x-b.x))+((a.y-b.y)*(c.y-b.y))
    const lengthAB = Math.hypot(b.x - a.x, b.y - a.y)
    const lengthBC = Math.hypot(c.x - b.x, c.y - b.y)

    if (lengthAB === 0 || lengthBC === 0){
        return false
    }

    const perpendicularDistance = Math.abs(orientation(a,b,c)) / lengthAB
    const perpendicularDistanceC = Math.abs(orientation(b,c,a))/lengthBC

    if ((perpendicularDistance <= tolerance || perpendicularDistanceC <= tolerance )&& dotProduct > 0){
        return true
    }
    return false
}


export function hasSelfIntersection(edges, tolerance = GEOMETRY_EPSILON, isClosed = false){
        for (let i = 0; i <  edges.length; i++){
            for (let j = i+1; j < edges.length; j++){
                if (j === i + 1){
                    if (adjacentEdgesOverlap(edges[i].start, edges[i].end, edges[j].end, tolerance)){
                        return true
                    }
                    continue
                }
                if (isClosed && i === 0 && j === edges.length - 1){
                    if (adjacentEdgesOverlap(edges[j].start, edges[j].end, edges[i].end, tolerance)){
                        return true
                    }
                    continue
                }
                if (segmentsIntersect(edges[i].start, edges[i].end, edges[j].start, edges[j].end)){
                    return true
                }
            }
        }
        return false
    }


export function calcGardenArea(vertices, pixelsPerMetre){
    if (vertices.length < 3){
        return 0
    }

    let sum = 0
    for (let i = 0; i < vertices.length; i++){
        const next = (i+1) % vertices.length
        const current = vertices[i]
        const nextVertex = vertices[next]

        sum += current.x * nextVertex.y - nextVertex.x * current.y
    }
    const areaPixelsSquared = Math.abs(sum)/2
    const areaMetresSquares = areaPixelsSquared / (pixelsPerMetre**2)
    return areaMetresSquares
}

export function isValidVertexMove(vertices, vertexIndex, newPosition, options){
    const {
        canvasWidth,
        canvasHeight,
        pixelsPerMetre,
        closed,
        firstVertexRadius
    } = options

    const {x, y} = newPosition

    if (vertexIndex < 0 || vertexIndex >= vertices.length || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > canvasWidth || y < 0 || y > canvasHeight){
        return false
    }

    const currentRadius = vertexIndex === 0 ? firstVertexRadius : 5

    for (const[index, vertex] of vertices.entries()){
        if (index === vertexIndex){
            continue
        }

        const otherRadius = index === 0 ? firstVertexRadius : 5
        const distance = Math.hypot(x - vertex.x,  y-vertex.y)

        if (distance < currentRadius + otherRadius){
            return false
        }
    }

    const updatedVertices = vertices.map((vertex, index) => index === vertexIndex ? {x,y} : vertex)
    const edges = []

    for (let i = 0; i < updatedVertices.length - 1; i++){
        edges.push({start: updatedVertices[i],end: updatedVertices[i+1]})
    }

    if (closed && updatedVertices.length >= 3){
        edges.push({start: updatedVertices.at(-1), end: updatedVertices[0]})
    }

    if (hasSelfIntersection(edges, VISUAL_OVERLAP_TOLERANCE, closed)){
        return false
    }

    if (closed && calcGardenArea(updatedVertices, pixelsPerMetre) <= 0){
        return false
    }
    return true
}