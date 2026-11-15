export const GEOMETRY_EPSILON = 1e-9 //tolerance for floating point comparisons
export const VISUAL_OVERLAP_TOLERANCE = 4 //pixel tolerance for edge validation

//used to check which side of AB point C lies on
export function orientation(a, b, c){
    const result = ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))
    return result
}

//defines a point as left or right or on the edge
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

//checks if point C is on the same line as AB
export function isCollinear(a,b,c){
    const lengthAB = Math.hypot(b.x - a.x, b.y - a.y)
    if (lengthAB === 0){
        return false
    }

    const perpendicularDistance = Math.abs(orientation(a, b, c))/lengthAB
    
    return perpendicularDistance <= GEOMETRY_EPSILON
}

//checks if a point is on a segment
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

//detects if segmenmts intersect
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

//detects segments that double back in the smae direction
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

//rejects polygons/lines that overlap or cross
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


//calculates the area of the polygon , uses the shoelace formula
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

//validates a vertext position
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

//uses ray casting to test if a point is inside or on a boundary
export function isPointInPolygon(point, vertices){
    if(vertices.length < 3){
        return false
    }

    for (let i = 0; i < vertices.length; i++){
        const start = vertices[i]
        const end = vertices[(i+1) % vertices.length]

        if (isPointOnSegment(start, end, point)){
            return true
        }
    }
    let inside = false

    for (let i=0, j = vertices.length-1; i<vertices.length; j = i++){
        const a = vertices[i]
        const b = vertices[j]

        const crosses = (a.y > point.y) !== (b.y > point.y)
        if (crosses){
            const intersectionX = a.x + (point.y - a.y) * (b.x - a.x) / (b.y - a.y)

            if (point.x < intersectionX){
                inside = !inside
            }
        }
    }
    return inside
}

//checks every vertes and part of the inner polyon is in the outer one
export function isPolygonInPolygon(inner, outer){
    if (inner.length < 3 || outer.length < 3){
        return false
    }

    if (!inner.every(point => isPointInPolygon(point, outer))){
        return false
    }

    const cross = (ax, ay, bx, by) => ax * by - ay * bx
    const numRange = value => Math.max(0, Math.min(1, value))

    //checking every edge of the inner polygon
    for (let i = 0; i < inner.length; i++){
        const a = inner[i]
        const b = inner[(i + 1) % inner.length]

        const rx = b.x - a.x
        const ry = b.y - a.y
        const lengthSquared = rx*rx + ry*ry

        if (lengthSquared < GEOMETRY_EPSILON **2){
            return false
        }

        const breakpoints = [0,1]

        //finding intersections with outer polygon edges
        for (let j=0 ; j < outer.length; j++){
            const c = outer[j]
            const d = outer[(j+1) % outer.length]

            const sx = d.x - c.x
            const sy = d.y - c.y
            const qx = c.x - a.x
            const qy = c.y - a.y

            const denominator = cross(rx, ry, sx, sy)

            if (Math.abs(denominator) <= GEOMETRY_EPSILON){
                if (isCollinear(a, b, c) && isCollinear(a, b, d)){
                    const t1 = (qx * rx + qy * ry) / lengthSquared
                    const t2 = ((d.x - a.x) * rx + (d.y - a.y) * ry) / lengthSquared

                    const low = Math.max(0, Math.min(t1, t2))
                    const high = Math.min(1, Math.max(t1, t2))

                    if (low <= high){
                        breakpoints.push(low, high)
                    }
                }
                continue
            }
            const t = cross(qx, qy, sx, sy) / denominator
            const u = cross(qx, qy, rx, ry) / denominator

            if ( t >= -GEOMETRY_EPSILON && t <= GEOMETRY_EPSILON + 1 && u >= -GEOMETRY_EPSILON && u <= GEOMETRY_EPSILON+1){
                breakpoints.push(numRange(t))
            }
        }
        breakpoints.sort((x,y) => x - y)

        for (let k = 1; k < breakpoints.length; k++){
            const left = breakpoints[k-1]
            const right = breakpoints[k]

            if (right - left <= GEOMETRY_EPSILON){
                continue
            }

            const t = (right + left) / 2
            const midpoint = { 
                x: a.x + t * rx,
                y: a.y + t * ry
            }

            if (!isPointInPolygon(midpoint, outer)){
                return false
            }
        }
    }
    return true
}

//validates a segment against a polygon, allows boudaries touching
export function isSegmentInPolygon(a, b, polygon){
    if(!isPointInPolygon(a, polygon) || !isPointInPolygon(b, polygon)){
        return false
    }

    const dx = b.x - a.x
    const dy = b.y - a.y
    const lengthSquared = dx * dx + dy * dy

    if (lengthSquared <= GEOMETRY_EPSILON**2){
        return false
    }

    const breakpoints = [0, 1]

    for (let i = 0; i < polygon.length; i++){
        const c = polygon[i]
        const d = polygon[(i+1) % polygon.length]

        const o1 = orientationSign(a, b, c)
        const o2 = orientationSign(a, b, d)
        const o3 = orientationSign(c, d, a)
        const o4 = orientationSign(c, d, b)

        if (o1 * o2 < 0 && o3 * o4 < 0){
            return false
        }

        if (isPointOnSegment(a, b, c)){
            const t = ((c.x - a.x) * dx + (c.y - a.y) * dy) / lengthSquared
            breakpoints.push(Math.max(0, Math.min(1,t)))
        }
    }
    breakpoints.sort((x,y) => x - y)

    for (let i = 1; i<breakpoints.length; i++){
        const left = breakpoints[i-1]
        const right = breakpoints[i]

        if (right - left <= GEOMETRY_EPSILON){
            continue
        }

        const t = (left + right) / 2
        const midpoint = { x: a.x + t * dx, y: a.y + t *dy}

        if (!isPointInPolygon(midpoint, polygon)){
            return false
        }
    }
    return true
}

//checks every point and edge of an unfinished obstacle againast the garden
export function isOpenLineInPolygon(vertices, gardenVertices){
    for (const vertex of vertices){
        if (!isPointInPolygon(vertex, gardenVertices)){
            return false
        }
    }
    for (let i = 0; i < vertices.length - 1; i++){
        if(!isSegmentInPolygon(vertices[i], vertices[i+1], gardenVertices)){
            return false
        }
    }
    return true
}

//tests polyogn interior, allows touching boundaries
export function isPointStrictlyInPolygon(point, polygon){
    //point on boundary is not strictly inside
    for (let i = 0; i < polygon.length; i++){
        const a = polygon[i]
        const b = polygon[(i+1) % polygon.length]

        if (isPointOnSegment(a,b,point)){
            return false
        }
    }
    return isPointInPolygon(point, polygon)
}

//returns the signes shoelace sum
function signedDoubleArea(vertices){
    let sum = 0

    for (let i=0; i<vertices.length; i++){
        const a = vertices[i]
        const b = vertices[(i+1) % vertices.length]

        sum += a.x * b.y - b.x * a.y
    }
    return sum
}

//checks if the interiors of polygons overlap
export function polygonsInteriorOverlap(first, second){
    if (first.length < 3 || second.length < 3){
        return false
    }
    const sameWinding = (signedDoubleArea(first) > 0) === (signedDoubleArea(second) > 0)

    for (let i = 0; i < first.length; i++){
        const a = first[i]
        const b = first[(i+1) % first.length]

        for (let j = 0; j < second.length; j++){
            const c = second[j]
            const d = second[(j + 1) % second.length]

            const o1 = orientationSign(a, b, c)
            const o2 = orientationSign(a, b, d)
            const o3 = orientationSign(c, d, a)
            const o4 = orientationSign(c, d, b)

            if (o1 * o2 < 0 && o3 * o4 < 0){
                return true
            }

            if (isCollinear(a, b, c) && isCollinear(a, b, d)){
                const dx = b.x - a.x
                const dy = b.y - a.y
                const lengthSquared = dx*dx + dy*dy

                if (lengthSquared === 0){
                    continue
                }

                const t1 = ((c.x - a.x) * dx + (c.y - a.y) * dy)/lengthSquared
                const t2 = ((d.x - a.x) * dx + (d.y - a.y) * dy)/lengthSquared

                const low = Math.max(0, Math.min(t1, t2))
                const high = Math.min(1, Math.max(t1, t2))
                const sharedLength = (high-low) * Math.sqrt(lengthSquared)

                if (sharedLength > GEOMETRY_EPSILON){
                    const sameDirection = dx * (d.x-c.x) + dy * (d.y -c.y) > 0
                    if (sameDirection === sameWinding){
                        return true
                    }
                }
            }
        }
    }

    //checking for vertices in other polygon
    if (first.some(p => isPointStrictlyInPolygon(p, second))){
        return true
    }

    if (second.some(p => isPointStrictlyInPolygon(p, first))){
        return true
    }

    //check interior polygons edges
    function edgePassesThroughInside(source, other){
        for (let i = 0; i < source.length; i++){
            const a = source[i]
            const b = source[(i+1) % source.length]

            const dx = b.x - a.x
            const dy = b.y - a.y
            const lengthSquared = dx*dx + dy*dy

            if (lengthSquared === 0){
                continue
            }

            const breakpoints = [0,1]
            for (const vertex of other){
                if (isPointOnSegment(a, b, vertex)){
                    const t= ((vertex.x - a.x) * dx + (vertex.y - a.y) * dy)/lengthSquared
                    breakpoints.push(Math.max(0, Math.min(1, t)))
                }
            }
            breakpoints.sort((x, y) => x-y)
        
            for (let k = 1; k < breakpoints.length; k++){
                const left = breakpoints[k-1]
                const right = breakpoints[k]

                if ((right - left) * Math.sqrt(lengthSquared) <= GEOMETRY_EPSILON){
                    continue
                }

                const t = (left + right) / 2
                const midpoint = {x: a.x + t * dx, y: a.y + t * dy}

                if (isPointStrictlyInPolygon(midpoint, other)){
                    return true
                }
            }
        
        }
        return false
    }
    return edgePassesThroughInside(first, second) || edgePassesThroughInside(second, first)

}

//checks if any part of a segment passes through a polygon interior
export function segmentPassesThroughInterior(a, b, polygon){
    if (polygon.length < 3){
        return false
    }

    if (isPointStrictlyInPolygon(a, polygon) || isPointStrictlyInPolygon(b, polygon)){
        return true
    }

    const dx = b.x - a.x
    const dy = b.y - a.y
    const lengthSquared = dx*dx + dy*dy

    if (lengthSquared <= GEOMETRY_EPSILON**2){
        return false
    }

    const cross = (ax, ay, bx, by) => ax * by - ay* bx
    const bound = t => Math.max(0, Math.min(1, t))
    const breakpoints = [0, 1]

    for (let i = 0; i < polygon.length; i++){
        const c = polygon[i]
        const d = polygon[(i+1) % polygon.length]

        const sx = d.x - c.x
        const sy = d.y - c.y
        const qx = c.x - a.x
        const qy = c.y - a.y
        const denominator = cross(dx, dy, sx, sy)

        if (Math.abs(denominator) <= GEOMETRY_EPSILON){
            if (isCollinear(a, b, c) && isCollinear(a, b, d)){
                const t1 = (qx * dx + qy * dy) / lengthSquared
                const t2 = ((d.x - a.x) * dx + (d.y - a.y) * dy) / lengthSquared

                const low = Math.max(0, Math.min(t1, t2))
                const high = Math.min(1, Math.max(t1,t2))

                if (low <= high){
                    breakpoints.push(bound(low), bound(high))
                }
            }
            continue
        }
        const t = cross(qx, qy, sx, sy)/denominator
        const u = cross(qx, qy, dx, dy) /denominator

        if (t >= -GEOMETRY_EPSILON && t <= GEOMETRY_EPSILON+1 && u >= -GEOMETRY_EPSILON && u <= GEOMETRY_EPSILON+1){
            breakpoints.push(bound(t))
        }
    }
    breakpoints.sort((x,y) => x-y)

    for (let i=1; i < breakpoints.length; i++){
        const left = breakpoints[i-1]
        const right = breakpoints[i]

        if (right - left <= GEOMETRY_EPSILON){
            continue
        }

        const t = (left + right)/2
        const midpoint = {x: a.x + t * dx, y: a.y + t * dy}

        if (isPointStrictlyInPolygon(midpoint, polygon)){
            return true
        }
    }
    return false
}