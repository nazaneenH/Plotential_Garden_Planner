import test from 'node:test'
import assert from 'node:assert/strict'
import { polygonsInteriorOverlap, isPolygonInPolygon, isValidVertexMove, segmentPassesThroughInterior } from '../src/utils/polygonGeometry.js'
import { equal } from 'node:assert'

const rectangle = (x1, y1, x2, y2) => [  
    {x: x1, y: y1},
    {x: x2, y: y1},
    {x: x2, y: y2},
    {x: x1, y: y2}
]

test('Overlapping obstacles are rejected', () => {
    const first = rectangle(0, 0, 100, 100)
    const second = rectangle(50,  50, 150, 150)

    assert.equal(polygonsInteriorOverlap(first, second), true)
})

test('Separate obstacles are allowed', () => {
    const first = rectangle(0, 0, 100,100)
    const second = rectangle(150, 150, 250, 250)

    assert.equal(polygonsInteriorOverlap(first, second), false)
})

test('Obstacles sharing an edge are allowed', () => {
    const first = rectangle(0, 0, 100, 100)
    const second = rectangle( 100, 0, 200, 200)

    assert.equal(polygonsInteriorOverlap(first, second), false)
})

test('Obstacles touching at a corner are allowed', () => {
    const first = rectangle(0, 0, 100, 100)
    const second = rectangle(100, 100, 200, 200)

    assert.equal(polygonsInteriorOverlap(first, second), false)
})

test('An obstacle completely unside another is rejected', () => {
    const first = rectangle(0, 0, 200, 200)
    const second = rectangle(50, 50, 100, 100)

    assert.equal(polygonsInteriorOverlap(first, second), true)
})

test ('Obstacle in the empty corner of an L-shaped polygon does not overlap', () =>{
    const lShape = [
        {x: 0, y: 0},
        {x: 200, y:0},
        {x: 200, y:60},
        {x: 60, y: 60},
        {x: 60, y: 200},
        {x: 0, y: 200}
    ]

    const second = rectangle(100,100, 150, 150)

    assert.equal(polygonsInteriorOverlap(lShape, second), false)
})

test('Identical obstacles are rejected', () => {
    const first = rectangle (0,0,100,100)
    const second = rectangle(0,0,100,100)

    assert.equal(polygonsInteriorOverlap(first, second), true)
})

test('Crossing obstacles are rejected', () => {
    const horizontal = rectangle(0, 40, 200, 80)
    const vertical = rectangle(80, 0, 120, 120)

    assert.equal(polygonsInteriorOverlap(horizontal, vertical), true)
})

test('Overlapping obstacles are rejectes with reversed vertex order', () =>{
    const first = rectangle(0, 0, 100, 100)
    const second = rectangle(50, 50, 150, 150).reverse()

    assert.equal(polygonsInteriorOverlap(first, second), true)
})

test('Obstacles sharing boundary but internally overlap are rejected', () => {
    const first = rectangle(0, 0, 100, 100)
    const second = rectangle(50, 0, 150, 100)
    assert.equal(polygonsInteriorOverlap(first, second), true)
})

test('Obstacle completely inside garden is accepted', () => {
    const garden = rectangle(0, 0, 300, 300)
    const obstacle = rectangle(50, 50, 150, 150)

    assert.equal(isPolygonInPolygon(obstacle, garden), true)
})

test('Obstacle partially outside garden is rejected', () => {
    const garden = rectangle(0, 0, 300, 300)
    const obstacle = rectangle(250, 100, 350, 200)

    assert.equal(isPolygonInPolygon(obstacle, garden), false)
})

test('Obstacle inside L-shaped garden is acceptet', () => {
    const garden = [
        {x: 0, y: 0},
        {x: 300, y: 0},
        {x: 300, y: 100},
        {x: 100, y: 100},
        {x: 100, y: 300},
        {x: 0, y: 300}
    ]
    const obstacle = rectangle(20, 150, 80, 250)

    assert.equal(isPolygonInPolygon(obstacle, garden), true)
})

test ('Obstacle edge crossing outside L-shaped garden is rejected', () => {
    const garden = [
        {x: 0, y: 0},
        {x: 300, y: 0},
        {x: 300, y: 100},
        {x: 100, y: 100},
        {x: 100, y: 300},
        {x: 0, y:  300}
    ]

    const obstacle = [
        {x: 50, y: 250},
        {x: 250, y: 50},
        {x: 50, y: 50}
    ]

    assert.equal(isPolygonInPolygon(obstacle, garden), false)

})

test('Obtsacle touching garden boundary is accepted', () => {
    const garden = rectangle (0, 0, 300, 300)
    const obstacle = rectangle(0, 50, 100, 150)

    assert.equal(isPolygonInPolygon(obstacle, garden), true)
})

test('Moving a vertex to a valid position is accepted', () => {
    const vertices = rectangle(100, 100, 200, 200)
    const newPosition = {x: 80, y: 80}
    const valid = isValidVertexMove(vertices, 0, newPosition, {
        canvasWidth: 800,
        canvasHeight: 500, 
        pixelPerMetre: 40, 
        closed: true,
        firstVertexRadius: 9
    })
    assert.equal(valid, true)
})

test ('Moving a vertex to create a self intersection is rejected', () => {
    const vertices = rectangle(100, 100, 200, 200)
    const newPosition = { x: 250, y: 150}
    const valid = isValidVertexMove(vertices, 0, newPosition, {
        canvasWidth: 800,
        canvasHeight: 500, 
        pixelsPerMetre: 40,
        closed: true, 
        firstVertexRadius: 9
    })
    assert.equal(valid, false)
})

test('Moving a vertex outside canvas is rejected', () => {
    const vertices = rectangle(100, 100, 200, 200)
    const newPosition = { x: -10, y: 80}
    const valid = isValidVertexMove(vertices, 0, newPosition, {
        canvasWidth: 800,
        canvasHeight: 500,
        pixelPerMetre: 40,
        closed: true,
        firstVertexRadius: 9
    })
    assert.equal(valid, false)
})

test('Moving a vertex too close to another is rejected', () => {
    const vertices = rectangle(100, 100, 200, 200)
    const newPosition = { x: 196, y: 100}
    const valid = isValidVertexMove(vertices, 0, newPosition, {
        canvasWidth:  800,
        canvasHeight: 500,
        pixelPerMetre: 40, 
        closed: true,
        firstVertexRadius: 9
    })
})

test('Moving unfinished polygon vertex to create self intersection is rejected', () =>{
    const vertices = [
        {x: 100, y: 100},
        {x: 200, y: 100},
        {x: 200, y: 200},
        {x: 100, y: 200}
    ]
    const newPosition = {x: 150, y: 50}
    const valid = isValidVertexMove(vertices, 3, newPosition, {
        canvasWidth: 800,
        canvasHeight: 500, 
        pixelPerMetre: 40, 
        closed: false,
        firstVertexRadius: 9
    })
    assert.equal(valid, false)
})

test('Obstacles sharing an edge with double coordinates is accepted', () => {
    const first = rectangle(0.1, 0.1, 100.1, 100.1)
    const second = rectangle(100.1, 0.1, 200.1, 100.1)
    assert.equal(polygonsInteriorOverlap(first, second), false)
})

test('Small overlap between obstacles is detected', () => {
    const first = rectangle(0,0, 100, 100)
    const second = rectangle(99.999, 10, 150, 90)
    assert.equal(polygonsInteriorOverlap(first,second), true)
})

test('Obstacles seperated by small gap is accepted', () => {
    const first = rectangle (0, 0, 100, 100)
    const second = rectangle(100.001, 0, 200, 100)

    assert.equal(polygonsInteriorOverlap(first, second), false)
})

test('Line crossing inside an obstacle is detected', () => {
    const obstacle = rectangle (0, 0, 100, 100)
    const start = {x: -10, y: 99.999}
    const end = {x: 110, y: 99.999}

    assert.equal(segmentPassesThroughInterior(start, end, obstacle), true)
})