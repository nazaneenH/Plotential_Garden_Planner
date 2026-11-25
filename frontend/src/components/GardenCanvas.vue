<script setup>
import { VISUAL_OVERLAP_TOLERANCE, hasSelfIntersection, calcGardenArea, isValidVertexMove} from '../utils/polygonGeometry'
import { ref, computed, nextTick, watch, markRaw } from 'vue'
import GardenPolygon from './GardenPolygon.vue'
import ObstaclePolygon from './ObstaclePolygon.vue'
import { isPolygonInPolygon, isOpenLineInPolygon, polygonsInteriorOverlap, isPointStrictlyInPolygon, segmentPassesThroughInterior} from '../utils/polygonGeometry'

    const stageConfig = {width: 1000, height: 650,}
    const gardenVertices = ref([])
    const linePoints = computed(() => gardenVertices.value.flatMap(vertex => [vertex.x, vertex.y]))
    const gardenFinished = ref(false)
    const gardenConfirmed = ref(false)
    const pixelsPerMetre = ref(50)
    const approxGardenWidth = ref(20)
    const approxGardenLength = ref(13)
    const canvasMargin = 25
    const maxPixelsPerMetre = 50
    const mousePosition = ref(null)
    const isDraggingVertex = ref(false)
    const selectedEdgeIndex = ref(null)
    const newEdgeLengthMetres = ref(null)
    const edgeLengthInput = ref(null)
    const gardenError = ref('')
    const showGardenMeas = ref(false)

    const drawingMode = ref('garden')
    const obstacles = ref([])
    const currentObstacleVertices = ref([])
    const obstaclesConfirmed = ref(false)
    const selectedObstacleIndex = ref(null)
    const selectedObstacleEdge = ref(null)
    const newObstacleEdgeLengthMetres = ref(null)
    const obstacleEdgeInput = ref(null)

    const sunMode = ref(null)
    const defaultSunlight = ref(null)
    const selectedSunCategory = ref(null)
    const sunlightZones = ref([])
    const currentSunVertices = ref([])
    const selectedSunZoneIndex = ref(null)  
    const sunZoneDragZoneOffset = ref({x: 0, y: 0})
    const sunlightConfirmed = ref(false)
    const sunlightColours = {
        full:{
            stroke: '#d97706',
            fill: 'rgba(250, 204, 21, 0.35)',
            defaultFill: 'rgba(250, 204, 21, 0.12)'
        },
        partial: {
            stroke: '#ea580c',
            fill: 'rgba(251, 146, 60, 0.35)',
            defaultFill: 'rgba(251, 146, 60, 0.12)'
        },
        shade: {
            stroke: '#2563eb',
            fill: 'rgba(96, 165, 250, 0.35)',
            defaultFill: 'rgba(96, 165, 250, 0.12)'
        }
    }

    const gridSpacing = computed(() => {
        const intervalsM = [0.5, 1, 2, 5, 10, 20, 50, 100]
        const interval = intervalsM.find(metres => metres * pixelsPerMetre.value >= 12) ?? 100
        return interval * pixelsPerMetre.value
    })
    const majorGridEvery = computed(() => {
        const interval = gridSpacing.value / pixelsPerMetre.value
        if (interval === 0.5 || interval === 5 || interval === 50){
            return 2
        }
        return 5
    })
    const verticalGridPositions = computed (() => Array.from({length: Math.floor(stageConfig.width / gridSpacing.value) + 1}, (_, index) => index * gridSpacing.value))
    const horizontalGridPositions = computed (() =>  Array.from({length: Math.floor(stageConfig.height / gridSpacing.value) + 1}, (_, index) => index * gridSpacing.value))

    const calculatedPixelsPerMetre = computed(() => {
        const width = approxGardenWidth.value
        const length = approxGardenLength.value
        if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(length) || length <= 0){
            return null
        }

        const availWidth = stageConfig.width - 2* canvasMargin
        const availHeight = stageConfig.height - 2* canvasMargin

        return Math.min(maxPixelsPerMetre, availWidth / width, availHeight / length)
    })

    watch(calculatedPixelsPerMetre, (newScale) => {
        if (gardenVertices.value.length === 0 && newScale != null){
            pixelsPerMetre.value = newScale
        }
    }, { immediate: true})


    //garden edges built and calc lengths
    const gardenEdges = computed(( ) => {
        const edges = []
        for(let i=0; i < gardenVertices.value.length-1; i++){
            const start = gardenVertices.value[i]
            const end = gardenVertices.value[i+1]

            const lengthM = Math.hypot(end.x - start.x, end.y - start.y) / pixelsPerMetre.value

            edges.push({start, end, lengthM})
        }
        if (gardenFinished.value && gardenVertices.value.length >= 3){
            const start = gardenVertices.value[gardenVertices.value.length-1]
            const end = gardenVertices.value[0]

            const lengthM = Math.hypot(end.x - start.x, end.y - start.y) / pixelsPerMetre.value
            edges.push({start, end, lengthM})
        }
        return edges
    })

    //length labels put near edge midpoint
    const edgeLabels = computed(() => {
        const labels = []

        for (const [index, edge] of gardenEdges.value.entries()){
            const start = edge.start
            const end = edge.end

            const dx = end.x - start.x
            const dy = end.y - start.y

            const distance = Math.hypot(dx, dy)

            if (distance === 0){
                continue
            }

            const normalX = dy /  distance
            const normalY = -dx /distance

            const midpointX = (start.x + end.x) / 2
            const midpointY = (start.y + end.y) / 2

            const isMostlyVert = Math.abs(dy) > Math.abs(dx)
            const labelOffset = isMostlyVert ? 30 : 20

            const labelX = midpointX + normalX * labelOffset
            const labelY = midpointY + normalY * labelOffset

            labels.push({edgeIndex: index, labelX, labelY, lengthM: edge.lengthM})
        }
        return labels
    })

    //preview next edge before plotting
    const previewLinePoints = computed(() => {
        if (gardenFinished.value || mousePosition.value === null || gardenVertices.value.length === 0 || isDraggingVertex.value || selectedEdgeIndex.value !== null){
            return []
        }
        const lastVertex = gardenVertices.value[gardenVertices.value.length-1]
        return [lastVertex.x, lastVertex.y, mousePosition.value.x, mousePosition.value.y]
    })

    //shows length of preview line
    const previewEdgeLength = computed(() => {
        if (previewLinePoints.value.length !== 4){
            return 0
        }
        const [x1, y1, x2, y2] = previewLinePoints.value
        
        const distance = Math.hypot(x2-x1, y2-y1)
        const lengthM = distance / pixelsPerMetre.value
        
        return lengthM
    })

    //ofsets the length label for clear viewing
    const previewLabelPos = computed(() => {
        if (previewLinePoints.value.length !== 4){
            return null
        }
        const [x1, y1, x2, y2] =previewLinePoints.value

        const dx = x2-x1 
        const dy = y2-y1

        const distance = Math.hypot(dx, dy)
        if (distance === 0){
            return null
        }
        
        const normalX = dy / distance
        const normalY = -dx / distance

        const midpointX = (x1 + x2) / 2
        const midpointY = (y1 + y2) / 2

        const isMostlyVert = Math.abs(dy) > Math.abs(dx)
        const labelOffset = isMostlyVert ? 30 : 20

        const labelX = midpointX + normalX * labelOffset
        const labelY = midpointY + normalY * labelOffset

        return {labelX, labelY}
    })
    
    //gets label of current edge being edited
    const selectedEdgeLabel = computed(() => {
        if (selectedEdgeIndex.value === null){
            return null
        }
        
        return edgeLabels.value.find(label => label.edgeIndex === selectedEdgeIndex.value) ?? null
    })

    const sunlightPreviewLinePoints = computed(() => {
        if (drawingMode.value !== 'sunlight' || currentSunVertices.value.length === 0 || !mousePosition.value){
            return []
        }
        const lastVertex = currentSunVertices.value.at(-1)
        return [lastVertex.x, lastVertex.y, mousePosition.value.x, mousePosition.value.y ]
    })

    //handles canvas clicks
    function handleStageClick(event){

        const stage = event.target.getStage()

        if (gardenVertices.value.length === 0 && calculatedPixelsPerMetre.value === null){
            gardenError.value = 'Please enter valid positive garden dimensions before drawing.'
            return
        }

        if(gardenConfirmed.value && drawingMode.value === 'garden' && event.target === stage){
            selectedObstacleIndex.value = null
            selectedSunZoneIndex.value = null
        }

        if (selectedEdgeIndex.value !== null || selectedObstacleEdge.value !== null){
            cancelEdgeEdit()
            cancelObstacleEdgeEdit()
            return
        }

        if (drawingMode.value === 'sunlight'){
            const position = stage.getPointerPosition()

            if (!position || event.target !== stage){
                return
            }

            const point = {x: position.x, y: position.y}
            const proposedVertices = [...currentSunVertices.value, point]

            if(!isOpenLineInPolygon(proposedVertices, gardenVertices.value)){
                gardenError.value = 'Sunlight zones must stay inside the garden'
                return
            }

            currentSunVertices.value.push(point)
            gardenError.value=''
            return
        }

        if (drawingMode.value === 'obstacle'){
            const position = stage.getPointerPosition()

            if (!position){
                return
            }

            if (event.target !== stage){
                return
            }

            const point ={ x: position.x, y: position.y}
            const insideObstacle = obstacles.value.some(obstacle => isPointStrictlyInPolygon(point, obstacle.vertices))

            if (insideObstacle){
                gardenError.value = 'Cannot place point inside an existing obstacle.'
                return
            }

            const previousVertex = currentObstacleVertices.value.at(-1)

            if (previousVertex){
                const crossesObstacle = obstacles.value.some(obstacle => segmentPassesThroughInterior(previousVertex, point, obstacle.vertices))
                if (crossesObstacle){
                    gardenError.value = 'Obstacle edges cannot pass through existing obstacles'
                return
            }
            }

            const proposedVertices = [...currentObstacleVertices.value, {x: position.x, y: position.y}]

            if (!isOpenLineInPolygon(proposedVertices, gardenVertices.value)){
                gardenError.value = 'Obstacle must stay inside the garden'
                return
            }

            currentObstacleVertices.value.push({x: position.x, y: position.y})
            gardenError.value = ''
            return
        }

        

        if (gardenFinished.value){
            return
        }

        const position = stage.getPointerPosition()

        if (gardenVertices.value.length > 0){
            const last = gardenVertices.value.at(-1)
            const distance = Math.hypot(position.x - last.x, position.y - last.y)

            const minimumDistance = gardenVertices.value.length === 1 ? 17 : 10
            if (distance < minimumDistance){
                return
            }
        }

        gardenError.value = ''
        gardenVertices.value.push(position)

        if (hasSelfIntersection(gardenEdges.value, VISUAL_OVERLAP_TOLERANCE, gardenFinished.value)) {
            gardenVertices.value.pop()
            gardenError.value = 'Point will create an invalid garden boundary.'   
        }
    }

    //updates pointer position for the edge previews
    function handleStageMouseMove(event){
        const stage = event.target.getStage()
        const position = stage.getPointerPosition()
        mousePosition.value = position
    }

    //clicking first point closes the polygon
    function handleVertexClick(index, event){
        event.cancelBubble = true

        if (selectedEdgeIndex.value !== null){
            cancelEdgeEdit()
            return
        }

        if (index === 0 && !gardenFinished.value && gardenVertices.value.length >= 3){
            finishGarden()
        }
    }

    //closes garden boundary only if there is enough area and valid edges
    function finishGarden(){
        gardenError.value = ''

        if (gardenVertices.value.length < 3){
            return
        }

        if (calcGardenArea(gardenVertices.value, pixelsPerMetre.value) <= 0){
            gardenError.value = 'Garden must have a non-zero area'
            return
        }

        gardenFinished.value = true

        if (hasSelfIntersection(gardenEdges.value, VISUAL_OVERLAP_TOLERANCE, gardenFinished.value)){
            gardenFinished.value = false
            gardenError.value = 'Garden edges cannot cross each other.'
            return
        }

        cancelEdgeEdit()
    }

    //locks garden boundary to prevent more edits
    function confirmGarden(){
        if (!gardenFinished.value || gardenConfirmed.value){
            return
        }

        cancelEdgeEdit()
        gardenConfirmed.value= true
        gardenError.value= ''
    }

    //resets the garden, obstacles and states
    function clearGarden(){
        cancelObstacleEdgeEdit()
        gardenVertices.value = []
        gardenFinished.value = false
        selectedEdgeIndex.value = null
        gardenError.value = ''

        obstacles.value = []
        currentObstacleVertices.value = []
        drawingMode.value = 'garden'

        gardenConfirmed.value = false
        obstaclesConfirmed.value = false
        selectedObstacleIndex.value = null
        showGardenMeas.value = false

        sunMode.value = null
        defaultSunlight.value = null
        selectedSunCategory.value = null
        sunlightZones.value = []
        currentSunVertices.value =[]
        selectedSunZoneIndex.value = null
        sunlightConfirmed.value = false
    }

    //moves garden points if it stays valid
    function handleVertexDrag(index, event){
        const vertex = gardenVertices.value[index]
        if (!vertex){
            return
        }

        const position = event.target.position()
        const valid = !gardenConfirmed.value && isValidVertexMove(gardenVertices.value, index, position, {
            canvasWidth: stageConfig.width, canvasHeight: stageConfig.height, pixelsPerMetre: pixelsPerMetre.value, closed: gardenFinished.value, firstVertexRadius: 12})

        if (!valid){
            event.target.position({ x: vertex.x, y: vertex.y})
            return
        }

        vertex.x = position.x
        vertex.y = position.y
    }

    //removes previews while garden is being dragged
    function handleVertexDragStart(){
        isDraggingVertex.value = true
    }
    function handleVertexDragEnd(){
        isDraggingVertex.value = false
    }

    //allows users to select length label
    async function handleEdgeLabelClick(index, event){
        event.cancelBubble = true

        if (gardenConfirmed.value || drawingMode.value !== 'garden'){
            return
        }
        const edge = gardenEdges.value[index]
        if (!edge){
            return 
        }
        selectedEdgeIndex.value = index
        newEdgeLengthMetres.value = Number(edge.lengthM.toFixed(2))

        await nextTick()
        edgeLengthInput.value?.select()
    }

    //removes edge length editing
    function cancelEdgeEdit(){
        selectedEdgeIndex.value = null
        newEdgeLengthMetres.value = null
    }

    //resizes the garden edge when edge length is changed, moves along current direction
    function applyEdgeLength(){
        if(gardenConfirmed.value){
            cancelEdgeEdit()
            return 
        }
        if (selectedEdgeIndex.value === null){
            return
        }

        const edge = gardenEdges.value[selectedEdgeIndex.value]

        if (!edge){
            return
        }

        const newLength = newEdgeLengthMetres.value
        if (!Number.isFinite(newLength) || newLength <= 0){
            return
        }

        const start = edge.start
        const end = edge.end

        const dx = end.x - start.x
        const dy = end.y - start.y

        const distance = Math.hypot(dx, dy)
        if (distance === 0){
            return
        }

        const newLengthPixels = newLength * pixelsPerMetre.value
        const scale = newLengthPixels / distance

        const newX = start.x + dx * scale
        const newY = start.y + dy * scale

        const endIndex = gardenVertices.value.indexOf(end)

        const valid = isValidVertexMove(gardenVertices.value, endIndex, {x: newX, y: newY}, {
            canvasWidth: stageConfig.width, canvasHeight: stageConfig.height, pixelsPerMetre: pixelsPerMetre.value, closed: gardenFinished.value, firstVertexRadius: 12})

        if (!valid) {
            cancelEdgeEdit()
            return
        }

        end.x = newX
        end.y = newY
        cancelEdgeEdit()
    }

    //can only start drawing obstacles after the garden has been confirmed
    function startObstacleDrawing(){
        if (!gardenConfirmed.value){
            gardenError.value = 'Finish drawing the garden boundary first'
            return
        }

        if (obstaclesConfirmed.value){
            gardenError.value = 'Obstacles have already been confirmed'
            return
        }

        cancelObstacleEdgeEdit()

        currentObstacleVertices.value = []
        drawingMode.value = 'obstacle'
        gardenError.value = ''
        selectedObstacleIndex.value = null
    }

    //remove unfishined obstacle and go back to garden mode
    function cancelObstacleDrawing(){
        cancelObstacleEdgeEdit()
        currentObstacleVertices.value=[]
        drawingMode.value = 'garden'
        gardenError.value= ''
    }


    //checks if the interiors overlap in existing obstacles, allows boundaries touching
    function overlapsExisitingObstacle(candidateVertices, excludedIndex = null){
        return obstacles.value.some((obstacle, index) => {
            if (index === excludedIndex){
                return false
            }
            return polygonsInteriorOverlap(candidateVertices, obstacle.vertices)
        })
    }
    
    //validates and saves obstacle inside garden
    function finishObstacle(){
        if (drawingMode.value !== 'obstacle'){
            return
        }
        const vertices = currentObstacleVertices.value

        if (vertices.length < 3){
            gardenError.value = 'An obstacle needs at least three vertices'
            return
        }

        if (calcGardenArea(vertices, pixelsPerMetre.value) <= 0){
            gardenError.value = 'Obstacle must have a non-zero area'
            return
        }

        const edges = vertices.map((start, index) => ({
            start, end: vertices[(index + 1) % vertices.length]
        }))

        if (hasSelfIntersection(edges, VISUAL_OVERLAP_TOLERANCE, true)){
            gardenError.value = 'Obstacle edges cannot intersect or overlap.'
            return
        }
        
        if(!isPolygonInPolygon(vertices, gardenVertices.value)){
            gardenError.value = 'The obstacle must be completely inside the garden boundary'
            return
        }

        if (overlapsExisitingObstacle(vertices)){
            gardenError.value = 'This obstacle overlaps an existing obstacle'
            return
        }

        cancelObstacleEdgeEdit()

        obstacles.value.push({
            vertices: vertices.map(vertex => ({ ...vertex  })) 
        })
        
        currentObstacleVertices.value = []
        drawingMode.value = 'garden'
        gardenError.value = ''
    }

    //removes last drawn point
    function undoLastPoint(){
        if (drawingMode.value === 'garden'){
            if (gardenConfirmed.value || gardenFinished.value){
                return
            }
            gardenVertices.value.pop()
        }else if (drawingMode.value === 'obstacle'){
            if (currentObstacleVertices.value.length === 0){
                return
            }
            cancelObstacleEdgeEdit()
            currentObstacleVertices.value.pop()
        } else if (drawingMode.value === 'sunlight'){
            if (currentSunVertices.value.length === 0){
                return
            }
            currentSunVertices.value.pop()
        }
        gardenError.value = ''
    }

    //deletes the selected obstacle if it is still being edited and not confirmed
    function deleteSelectedObstacle(){
        if (selectedObstacleIndex.value === null || obstaclesConfirmed.value){
            return
        }
        cancelObstacleEdgeEdit()
        obstacles.value.splice(selectedObstacleIndex.value, 1)
        selectedObstacleIndex.value = null
        gardenError.value = ''
    }

    //validates changes to an obstacle and accepts a dragged point
    function handleObstacleVertexDrag(obstacleIndex, vertexIndex, event){
        const obstacle = obstacles.value[obstacleIndex]
        if (!obstacle){
            return
        }

        const vertex = obstacle.vertices[vertexIndex]
        if (!vertex){
            return
        }
        
        const position = event.target.position()
        const valid = !obstaclesConfirmed.value &&
            drawingMode.value === 'garden' && 
            isValidVertexMove(obstacle.vertices, vertexIndex, position, {canvasWidth: stageConfig.width, canvasHeight: stageConfig.height, pixelsPerMetre: pixelsPerMetre.value, closed: true, firstVertexRadius: 9})
        

        const proposedVertices = obstacle.vertices.map((vertex, index) => index === vertexIndex ? { x: position.x, y: position.y} : vertex)
        const isContained = valid && isPolygonInPolygon(proposedVertices, gardenVertices.value)
        const isOverlapping = valid && isContained && overlapsExisitingObstacle(proposedVertices, obstacleIndex)

        if (!valid || !isContained || isOverlapping){
            event.target.position({ x: vertex.x, y: vertex.y})
            return
        }
        obstacle.vertices = obstacle.vertices.map((currentVertex, index) => index === vertexIndex ? {x: position.x, y: position.y}: currentVertex)

        selectedObstacleIndex.value = obstacleIndex
    }

    //checks the obstacle is not entering anothers interior
    function isUnfinishedObstacleClear(vertices){
        return obstacles.value.every(obstacle => {
            const hasInsideVertex = vertices.some(vertex => isPointStrictlyInPolygon(vertex, obstacle.vertices))
            
            if (hasInsideVertex){
                return false
            }

            for (let i=0; i< vertices.length -1; i++){
                if (segmentPassesThroughInterior(vertices[i], vertices[i+1], obstacle.vertices)){
                    return false
                }
            }
            return true
        })
    }

    //makes sure dragged points stay in valid space
    function handleCurrentObstacleVertexDrag(vertexIndex, event){
        if (drawingMode.value !== 'obstacle'){
            return
        }

        const vertex = currentObstacleVertices.value[vertexIndex]
        if (!vertex){
            return
        }

        const position = event.target.position()
        const valid = isValidVertexMove(currentObstacleVertices.value, vertexIndex, position, {
            canvasWidth: stageConfig.width, canvasHeight: stageConfig.height, pixelsPerMetre: pixelsPerMetre.value, closed: false, firstVertexRadius: 9})

        const proposedVertices = currentObstacleVertices.value.map((vertex, index) => index === vertexIndex ? {x: position.x, y: position.y} : vertex)
        const isContained = valid && isOpenLineInPolygon(proposedVertices, gardenVertices.value)
        const isClear = isContained && isUnfinishedObstacleClear(proposedVertices)

        if(!valid || !isContained || !isClear){
            event.target.position({x: vertex.x, y: vertex.y})
            return
        }

        vertex.x = position.x
        vertex.y = position.y
    }

    //lets users edit the length of obstacle edges
    async function handleObstacleEdgeLabelClick(obstacleIndex, label) {
        if (obstaclesConfirmed.value){
            return
        }

        const isCurrent = obstacleIndex === null

        if ((isCurrent && drawingMode.value !== 'obstacle') || (!isCurrent && drawingMode.value !== 'garden')){
            return
        }

        const vertices = isCurrent ? currentObstacleVertices.value : obstacles.value[obstacleIndex]?.vertices
        if (!vertices){
            return
        }

        const edgeIndex = label.edgeIndex
        const edgeCount = isCurrent ? vertices.length -1: vertices.length
        if (edgeIndex < 0 || edgeIndex >= edgeCount){
            return
        }

        selectedObstacleEdge.value = {obstacleIndex, edgeIndex, x: label.x, y: label.y}
        newObstacleEdgeLengthMetres.value = Number(label.lengthM.toFixed(2))

        if (!isCurrent){
            selectedObstacleIndex.value = obstacleIndex
        }
        await nextTick()
        obstacleEdgeInput.value?.select()
    }

    //moves obstacle point to match the input length, only when valid
    function applyObstacleEdgeLength() {
        const selection = selectedObstacleEdge.value

        if (!selection || obstaclesConfirmed.value) {
            return
        }

        const isCurrent = selection.obstacleIndex === null
        const vertices = isCurrent ? currentObstacleVertices.value : obstacles.value[selection.obstacleIndex]?.vertices

        if (!vertices) {
            cancelObstacleEdgeEdit()
            return
        }

        const newLength = newObstacleEdgeLengthMetres.value

        if (!Number.isFinite(newLength) || newLength <= 0) {
            gardenError.value = 'Enter a valid positive edge length.'
            return
        }

        const edgeIndex = selection.edgeIndex
        const edgeCount = isCurrent ? vertices.length - 1 : vertices.length

        if (edgeIndex < 0 || edgeIndex >= edgeCount) {
            cancelObstacleEdgeEdit()
            return
        }

        const start = vertices[edgeIndex]
        const endIndex = (edgeIndex + 1) % vertices.length
        const end = vertices[endIndex]

        const dx = end.x - start.x
        const dy = end.y - start.y
        const distance = Math.hypot(dx, dy)

        if (distance === 0) {
            gardenError.value = 'Cannot resize a zero-length edge.'
            return
        }

        const newLengthPixels = newLength * pixelsPerMetre.value
        const scale = newLengthPixels / distance

        const newPosition = {
            x: start.x + dx * scale,
            y: start.y + dy * scale
        }

        const valid = isValidVertexMove(vertices, endIndex, newPosition,{
            canvasWidth: stageConfig.width,
            canvasHeight: stageConfig.height,
            pixelsPerMetre: pixelsPerMetre.value,
            closed: !isCurrent,
            firstVertexRadius: 9}
        )

        const proposedVertices = vertices.map((vertex, index) => index === endIndex ? newPosition : vertex)
        const isContained = valid && ( isCurrent ? isOpenLineInPolygon(proposedVertices, gardenVertices.value) : isPolygonInPolygon(proposedVertices, gardenVertices.value))
        const isOverlapping = valid && isContained && !isCurrent && overlapsExisitingObstacle(proposedVertices, selection.obstacleIndex)
        const isClear = !isCurrent || (isContained && isUnfinishedObstacleClear(proposedVertices))

        if (!valid || !isContained || isOverlapping || !isClear) {
            gardenError.value = 'This change would create an invalid obstacle or overlapping obstacle.'
            return
        }

        if (isCurrent) {
            currentObstacleVertices.value[endIndex] = newPosition
        } else {
            const obstacle = obstacles.value[selection.obstacleIndex]
            obstacle.vertices = obstacle.vertices.map((vertex, index) =>index === endIndex ? newPosition : vertex)
        }

        gardenError.value = ''
        cancelObstacleEdgeEdit()
    }

    //close the obstacle length input with no changes made
    function cancelObstacleEdgeEdit() {
        selectedObstacleEdge.value = null
        newObstacleEdgeLengthMetres.value = null
    }

    //moves the entire obstacle
    function handleObstacleMove(obstacleIndex, {dx, dy}){
        if (obstaclesConfirmed.value || drawingMode.value !== 'garden'){
            return
        }

        const obstacle = obstacles.value[obstacleIndex]
        if (!obstacle){
            return
        }

        const proposedVertices = obstacle.vertices.map(vertex => ({ x: vertex.x + dx, y: vertex.y + dy}))
        const insideCanvas = proposedVertices.every(vertex => vertex.x >= 0 && vertex.x <= stageConfig.width && vertex.y >= 0 && vertex.y <= stageConfig.height)
        const isContained = insideCanvas && isPolygonInPolygon(proposedVertices, gardenVertices.value)
        const isOverlapping = isContained && overlapsExisitingObstacle(proposedVertices, obstacleIndex)

        if (!isContained || isOverlapping){
            gardenError.value = 'Cannot move the obstacle outside the garden or into another obstacle'
            return
        }

        obstacle.vertices = proposedVertices
        selectedObstacleIndex.value = obstacleIndex
        gardenError.value = ''
    }

    //validates all obstacles again and locks the layout
    function confirmAllObstacles(){
        if (!gardenConfirmed.value || obstaclesConfirmed.value || drawingMode.value === 'obstacle'){
            return
        }

        for (const [index, obstacle] of obstacles.value.entries()){
            const vertices = obstacle.vertices

            if (vertices.length < 3){
                gardenError.value = `Obstacle ${index + 1} must have at least three vertices`
                return
            }

            const edges = vertices.map((start, i) => ({
                start, end: vertices[(i+1) % vertices.length]
            }))

            const hasValidArea = calcGardenArea(vertices, pixelsPerMetre.value) > 0
            const hasInvalidEdges = hasSelfIntersection(edges, VISUAL_OVERLAP_TOLERANCE, true)
            const isContained = isPolygonInPolygon(vertices, gardenVertices.value)

            if (!hasValidArea || hasInvalidEdges || !isContained){
                gardenError.value = `Obstacle ${index + 1} has invalid geometry or extends outside the gardens`
                return
            }
        }

        for (let i=0; i < obstacles.value.length; i++){
            for (let j=i+1; j < obstacles.value.length; j++){
                const first = obstacles.value[i].vertices
                const second = obstacles.value[j].vertices
                if (polygonsInteriorOverlap(first, second)){
                    gardenError.value = `Obstacles ${i + 1} and ${j + 1} overlap.`
                    return
                }
            }
        }
        cancelObstacleEdgeEdit()
        selectedObstacleIndex.value = null
        obstaclesConfirmed.value = true
        gardenError.value =''
    }

    function handleGardenMove({dx, dy}){
        if (!gardenFinished.value || gardenConfirmed.value){
            return
        }
        const proposedVertices = gardenVertices.value.map(vertex => ({
            x: vertex.x + dx,
            y: vertex.y + dy
        }))

        const insideCanvas = proposedVertices.every(vertex => 
            vertex.x >= 0 &&
            vertex.x <= stageConfig.width &&
            vertex.y >= 0 &&
            vertex.y <= stageConfig.height
        )

        if(!insideCanvas){
            gardenError.value = 'Garden must remain inside the canvas'
            return
        }

        gardenVertices.value = proposedVertices
        gardenError.value = ''
    }

    watch(defaultSunlight, () => {
        selectedSunCategory.value = null
    })

    function startSunDrawing(){
        if (!obstaclesConfirmed.value || sunMode.value !== 'manual' || !defaultSunlight.value || !selectedSunCategory.value || sunlightConfirmed.value){
            return
        }

        currentSunVertices.value = []
        drawingMode.value = 'sunlight'
        gardenError.value = ''
    }

    function cancelSunDrawing(){
        currentSunVertices.value = []
        drawingMode.value = 'garden'
        gardenError.value = ''
    }

    watch(sunMode, (newMode) => {
        if (newMode !== 'manual' && drawingMode.value === 'sunlight'){
            cancelSunDrawing()
        }
    })

    function finishSunZone(){
        if (drawingMode.value !== 'sunlight'){
            return
        }
        const vertices = currentSunVertices.value
        if (vertices.length < 3){
            gardenError.value = 'A sunlight zone must have non-zero area'
            return
        }

        if (calcGardenArea(vertices, pixelsPerMetre.value) <=0){
            gardenError.value = 'Sunlight zone musgt have non-zero area'
            return
        }

        const edges = vertices.map((start, index) => ({
            start, end: vertices[(index + 1) % vertices.length]
        }))

        if (hasSelfIntersection(edges, VISUAL_OVERLAP_TOLERANCE, true)){
            gardenError.value = 'Sunlight zone edges cannot intersect'
            return
        }

        if (!isPolygonInPolygon(vertices, gardenVertices.value)){
            gardenError.value = 'Sunlight zone must remain inside garden'
            return
        }

        const overlapsZone = sunlightZones.value.some(zone => polygonsInteriorOverlap(vertices, zone.vertices))

        if (overlapsZone) {
            gardenError.value = 'Sunlight zones cannot overlap'
            return
        }

        sunlightZones.value.push({
            category: selectedSunCategory.value,
            vertices: vertices.map(vertex => ({ ...vertex }))
        })

        currentSunVertices.value = []
        drawingMode.value = 'garden'
        gardenError.value = ''
    }

    function handleSunVertexClick(index, event){
        event.cancelBubble = true
        if (drawingMode.value === 'sunlight' && index === 0 && currentSunVertices.value.length >= 3){
            finishSunZone()
        }
    }

    function deleteSunZone(index){
        if (drawingMode.value === 'sunlight' || sunlightConfirmed.value === true){
            return
        }

        sunlightZones.value.splice(index, 1)
        selectedSunZoneIndex.value = null
        gardenError.value = ''
    }

    function deleteSelectedSunZone(index){
        if(selectedSunZoneIndex.value === null || drawingMode.value === 'sunlight'){
            return
        }
        deleteSunZone(selectedSunZoneIndex.value)
    }

    function handleSunVertexDrag(vertexIndex, event){
        const zoneIndex = selectedSunZoneIndex.value
        if (zoneIndex === null || drawingMode.value === 'sunlight' || sunlightConfirmed.value){
            return
        }
        const zone = sunlightZones.value[zoneIndex]
        if (!zone){
            return
        }

        const vertex = zone.vertices[vertexIndex]
        if(!vertex){
            return
        }

        const position = event.target.position()
        const valid = isValidVertexMove(zone.vertices, vertexIndex, position,
        {canvasWidth: stageConfig.width, canvasHeight: stageConfig.height, pixelsPerMetre: pixelsPerMetre.value, closed: true, firstVertexRadius: 4})

        const proposedVertices = zone.vertices.map((currentVertex, index) => index === vertexIndex ? {x: position.x, y: position.y} : currentVertex)
        const isContained = valid && isPolygonInPolygon(proposedVertices, gardenVertices.value)
        const isOverlapping = isContained && sunlightZones.value.some((otherZone, index) => index !== zoneIndex && polygonsInteriorOverlap(proposedVertices, otherZone.vertices))

        if (!valid || !isContained || isOverlapping){
            event.target.position({
                x: vertex.x,
                y: vertex.y
            })
            return
        }

        zone.vertices = proposedVertices
        gardenError.value = ''
        
    }

    function handleSunZoneMove(zoneIndex, {dx, dy}){
        const zone = sunlightZones.value[zoneIndex]
        if (!zone || sunlightConfirmed.value || drawingMode.value !== 'garden'){
            return
        }
        const proposedVertices = zone.vertices.map(vertex => {
            return { x: vertex.x + dx, y: vertex.y + dy }
        })
        const insideCanvas = proposedVertices.every(vertex => 
            vertex.x >= 0 &&
            vertex.x <= stageConfig.width &&
            vertex.y >= 0 && 
            vertex.y <= stageConfig.height
        )
        const isContained = insideCanvas && isPolygonInPolygon(proposedVertices, gardenVertices.value)
        const isOverlapping = sunlightZones.value.some((otherZone, index) => {
            if (index === zoneIndex){
                return false
            }return polygonsInteriorOverlap (proposedVertices, otherZone.vertices)
        })

        if (!isContained || isOverlapping){
            gardenError.value = 'Cannot move sunlight zone outside the garden or into another zone'
            return
        }  

        zone.vertices = proposedVertices
        selectedSunZoneIndex.value = zoneIndex
        gardenError.value = ''
    }

    function handleSunZoneDragEnd(zoneIndex, event){
        const offset = event.target.position()
        event.target.position ({x: 0, y: 0})
        handleSunZoneMove(zoneIndex, {dx: offset.x, dy: offset.y})
        sunZoneDragZoneOffset.value={x: 0, y:0}
    }

    function handleSunZoneDragMove(zoneIndex, event){
        selectedSunZoneIndex.value = zoneIndex
        sunZoneDragZoneOffset.value = event.target.position()
    }

    function confirmSunlight(){
        if (!obstaclesConfirmed.value || sunlightConfirmed.value || drawingMode.value === 'sunlight'){
            return
        }
        if (sunMode.value !== 'manual' && sunMode.value !== 'skip'){
            gardenError.value = 'Select a sunlight option'
            return
        }
        if (sunMode.value === 'manual' && !defaultSunlight.value){
            gardenError.value = "Select a default sunlight category"
            return
        }

        sunlightConfirmed.value = true
        selectedSunZoneIndex.value = null
        gardenError.value = ''
    }

</script>

<template>
    <div style="position: relative; display: inline-block;">
        <div>
            <label>Approximate garden width (m)</label>
            <input type="number" min="0.1" step="0.1" v-model.number="approxGardenWidth" :disabled="gardenVertices.length>0"/>
            <label>Approximate garden height (m)</label>
            <input type="number" min="0.1" step="0.1" v-model.number="approxGardenLength" :disabled="gardenVertices.length>0"/>
        </div>
        <div>
            <p v-if="calculatedPixelsPerMetre !== null"> Calculated drawing scale: {{ calculatedPixelsPerMetre.toFixed(2) }} pixels per metre</p>
            <p v-else style="color: red">Please enter valid garden dimensions</p>
        </div>
        <v-stage :config="stageConfig" @click="handleStageClick" @mousemove="handleStageMouseMove"> 
            <v-layer>
                <v-line 
                    v-for="(x, index) in verticalGridPositions"
                        :key = "'v-' + index"
                        :config="{
                            points: [x, 0, x, stageConfig.height],
                            stroke: index % majorGridEvery === 0 ? '#94a3b8' : '#d1d5db',
                            strokeWidth: index % majorGridEvery === 0 ? 1.4 : 0.7,
                            listening: false
                        }"
                />
                <v-line
                    v-for="(y, index) in horizontalGridPositions"
                        :key = "'h-' + index"
                        :config="{
                            points: [0, y, stageConfig.width, y],
                            stroke: index % majorGridEvery === 0 ? '#94a3b8' : '#d1d5db',
                            strokeWidth: index % majorGridEvery === 0 ? 1.4 : 0.7,
                            listening: false
                        }"
                />
            </v-layer>
            <!--interactive garden boundary and obstacles-->
            <v-layer>
                <GardenPolygon
                    :vertices="gardenVertices"
                    :line-points="linePoints"
                    :finished="gardenFinished"
                    :preview-line-points="previewLinePoints"
                    :edge-labels="edgeLabels"
                    :selected-edge-index="selectedEdgeIndex"
                    :preview-label-position="previewLabelPos"
                    :preview-edge-length="previewEdgeLength"
                    :interactive="!gardenConfirmed && drawingMode !== 'obstacle'"
                    :confirmed="gardenConfirmed"
                    :canvas-width="stageConfig.width"
                    :canvas-height="stageConfig.height"
                    :show-measurements="showGardenMeas"
                    :sunlight-active="obstaclesConfirmed && sunMode === 'manual' && !!defaultSunlight"
                    :boundary-line="obstaclesConfirmed && sunMode === 'manual' && defaultSunlight ? '#6b7280' : 'darkgreen'"
                    @vertex-click="handleVertexClick"
                    @vertex-drag="handleVertexDrag"
                    @vertex-drag-start="handleVertexDragStart"
                    @vertex-drag-end="handleVertexDragEnd"
                    @edge-label-click="handleEdgeLabelClick"
                    @move="handleGardenMove"
                />
                <v-line
                    v-if="obstaclesConfirmed && sunMode === 'manual' && defaultSunlight"
                    :config="{
                        points: linePoints,
                        closed: true,
                        fill: sunlightColours[defaultSunlight].defaultFill,
                        listening: false
                    }"
                />
                <template v-if="sunMode === 'manual' && defaultSunlight">
                    <v-line
                        v-for="(zone, index) in sunlightZones"
                        @click="selectedSunZoneIndex = index"
                        @dragmove="handleSunZoneDragMove(index, $event)"
                        @dragend="handleSunZoneDragEnd(index, $event)"
                        :key="'sun-zone-' + index"
                        :config="{
                            points: zone.vertices.flatMap(vertex => [vertex.x, vertex.y]),
                            closed: true,
                            stroke: sunlightColours[zone.category].stroke,
                            strokeWidth: selectedSunZoneIndex === index ? 4 : 2,
                            fill: sunlightColours[zone.category].fill,
                            listening: drawingMode !== 'sunlight' && !sunlightConfirmed,
                            draggable: drawingMode === 'garden' && !sunlightConfirmed
                        }"
                    />
                    <template v-if="selectedSunZoneIndex !== null && sunlightZones[selectedSunZoneIndex] && drawingMode !== 'sunlight' && !sunlightConfirmed">
                        <v-circle 
                            v-for="(vertex, index) in sunlightZones[selectedSunZoneIndex].vertices"
                            :key="'selected-sun-vertex-' + index"
                            @dragmove="handleSunVertexDrag(index, $event)"
                            :config="{
                                x: vertex.x + sunZoneDragZoneOffset.x,
                                y: vertex.y + sunZoneDragZoneOffset.y,
                                radius: 4,
                                fill: 'white',
                                stroke: sunlightColours[sunlightZones[selectedSunZoneIndex].category].stroke,
                                strokeWidth: 2,
                                listening: true,
                                draggable: true
                            }"
                        />
                    </template>
                </template>
                <v-line 
                    v-if="drawingMode === 'sunlight'" 
                    :config="{
                        points: currentSunVertices.flatMap(vertex => [vertex.x, vertex.y]),
                        stroke: sunlightColours[selectedSunCategory].stroke,
                        strokeWidth: 2,
                        dash: [6,4],
                        listening: false
                }"/>
                <v-line 
                    v-if="drawingMode === 'sunlight'"
                    :config="{
                        points: sunlightPreviewLinePoints,
                        stroke: sunlightColours[selectedSunCategory].stroke,
                        strokeWidth: 2,
                        dash: [6,4],
                        listening: false
                    }"
                />
                <v-circle
                v-for="(vertex, index) in currentSunVertices"
                :key="'sun-' + index"
                @click="handleSunVertexClick(index, $event)"
                :config="{
                    x: vertex.x,
                    y: vertex.y,
                    radius: index === 0 ? 6 : 3,
                    fill: sunlightColours[selectedSunCategory].stroke,
                    listening: index === 0
                }"/>
                <ObstaclePolygon 
                    v-for="(obstacle, index) in obstacles"
                    :key="index"
                    :vertices="obstacle.vertices"
                    :finished="true"
                    :pixels-per-metre="pixelsPerMetre"
                    :selected="selectedObstacleIndex === index"
                    :selectable="drawingMode !== 'obstacle' && !obstaclesConfirmed"
                    :confirmed="obstaclesConfirmed"
                    :show-measurements="!obstaclesConfirmed || showGardenMeas"
                    @select="selectedObstacleIndex = index"
                    @vertex-drag="(vertexIndex, event) => handleObstacleVertexDrag(index, vertexIndex, event)"
                    @edge-label-click="label => handleObstacleEdgeLabelClick(index, label)"
                    @move="offset => handleObstacleMove(index, offset)"
                />
                <ObstaclePolygon
                    v-if="drawingMode === 'obstacle'"
                    :vertices="currentObstacleVertices"
                    :finished="false"
                    :mouse-position="selectedObstacleEdge?.obstacleIndex === null && selectedObstacleEdge ? null : mousePosition"
                    :pixels-per-metre="pixelsPerMetre"
                    @finish="finishObstacle"
                    @vertex-drag="handleCurrentObstacleVertexDrag"
                    @edge-label-click="label => handleObstacleEdgeLabelClick(null, label)"
                />
            </v-layer>
        </v-stage>
        <label v-if="gardenConfirmed">
            <input type="checkbox" v-model="showGardenMeas"/>
            Show Measurements
        </label>
        <!--length inputs are put over the edge labels-->
        <input
            v-if="selectedEdgeLabel"
            @keydown.esc.stop.prevent="cancelEdgeEdit"
            @keydown.enter.stop.prevent="applyEdgeLength"
            ref="edgeLengthInput"
            type="number"
            min="0.01"
            step="0.01"
            v-model.number="newEdgeLengthMetres"
            :style="{
                position: 'absolute',
                left: selectedEdgeLabel.labelX + 'px',
                top: selectedEdgeLabel.labelY + 'px',
                transform: 'translate(-50%, -50%)',
                width: '80px',
                textAlign: 'center',
                zIndex: 10,
            }"
        />
        <input 
            v-if="selectedObstacleEdge"
            ref="obstacleEdgeInput"
            type="number"
            min="0.01"
            step="0.01"
            v-model.number="newObstacleEdgeLengthMetres"
            @keydown.enter.stop.prevent="applyObstacleEdgeLength"
            @keydown.esc.stop.prevent="cancelObstacleEdgeEdit"
            :style="{
                position: 'absolute',
                left: selectedObstacleEdge.x + 'px',
                top: selectedObstacleEdge.y + 'px',
                transform: 'translate(-50%, -50%)',
                width: '80px',
                textAlign: 'center',
                zIndex: 10
            }"
        />
    

    <button v-if="!gardenFinished" :disabled="gardenVertices.length < 3" @click="finishGarden"> Close Garden</button>
    <button v-if="gardenFinished && !gardenConfirmed" @click="confirmGarden">Confirm Garden</button>
    <button :disabled="drawingMode === 'sunlight' ? currentSunVertices.length === 0 : drawingMode === 'obstacle' ? currentObstacleVertices.length === 0 : gardenFinished || gardenConfirmed || gardenVertices.length === 0"
    @click="undoLastPoint">Undo Last Point</button>
    <button @click="clearGarden"> Clear Garden</button>
    <button @click="startObstacleDrawing" :disabled="!gardenConfirmed || drawingMode === 'obstacle' || obstaclesConfirmed">Add Obstacle</button>
    <button v-if="drawingMode === 'obstacle'" @click="cancelObstacleDrawing">Cancel Obstacle</button>
    <button :disabled="selectedObstacleIndex === null || drawingMode === 'obstacle' || obstaclesConfirmed" @click="deleteSelectedObstacle">Delete Selected Obstacle</button>
    <button v-if="gardenConfirmed && !obstaclesConfirmed && drawingMode === 'garden'" @click="confirmAllObstacles">Confirm all obstacles</button>
    <div v-if="obstaclesConfirmed">
        <h3>Sunlight information (optional)</h3>
        <label>
            <input
                type = "radio"
                value = "manual"
                v-model = "sunMode"
                :disabled = "sunlightConfirmed"
            />
            Define sunlight zones
        </label>
        <label>
            <input
                type="radio"
                value="skip"
                v-model="sunMode"
                :disabled = "sunlightConfirmed"
            />
            Skip sunlight information
        </label>
        <div v-if="sunMode === 'manual'">
            <label for="default-sunlight"></label>
            <select id="default-sunlight" v-model="defaultSunlight" :disabled="drawingMode === 'sunlight' || sunlightConfirmed">
                <option :value="null" disabled> Select majority sunlight condition</option>
                <option value="full" :disabled="sunlightZones.some(zone => zone.category === 'full')">Full Sun</option>
                <option value="partial" :disabled="sunlightZones.some(zone => zone.category === 'partial')">Partial Sun</option>
                <option value="shade" :disabled="sunlightZones.some(zone => zone.category === 'shade')">Shade</option>
            </select>
        </div>
        <div v-if="sunMode === 'manual' && defaultSunlight">
            <label for="exception-sunlight">Sunlight category for next zone:</label>
            <select id="exception-sunlight" v-model="selectedSunCategory" :disabled="drawingMode === 'sunlight' || sunlightConfirmed">
                <option :value="null" disabled>Select a category</option>
                <option v-if="defaultSunlight !== 'full'" value="full">Full Sun</option>
                <option v-if="defaultSunlight !== 'partial'" value="partial">Partial Sun</option>
                <option v-if="defaultSunlight !== 'shade'" value="shade">Shade</option>
            </select>
        </div>
        <div v-if="sunMode === 'manual' && defaultSunlight">
            <button v-if="drawingMode !== 'sunlight'" :disabled="!selectedSunCategory || sunlightConfirmed" @click="startSunDrawing"> Draw Sunlight Zone </button>
            <button v-else @click="cancelSunDrawing"> Cancel Sunlight Zone </button>
            <button v-if="drawingMode === 'sunlight'" :disabled="currentSunVertices.length < 3" @click="finishSunZone">Finish Sunlight Zone</button>
            <button :disabled="selectedSunZoneIndex === null || drawingMode === 'sunlight' || sunlightConfirmed" @click="deleteSelectedSunZone">Delete Selected Zone</button>
        </div>
        <div v-if="sunMode === 'manual' && sunlightZones.length > 0">
            <h4> Saved Sunlight Zones </h4>
            <div v-for="(zone, index) in sunlightZones" :key="index">
                <span> Zone {{ index + 1 }} - {{  zone.category }}</span>
                <button :disabled="drawingMode === 'sunlight' || sunlightConfirmed" @click="deleteSunZone(index)">Delete</button>
            </div>
        </div>
        <button @click="confirmSunlight()" :disabled="sunlightConfirmed || drawingMode === 'sunlight'">Confirm Sunlight Zones</button> 
    </div>
    <p v-if="gardenError" style="color: red;">{{ gardenError }}</p>

    <p>Garden area: {{ calcGardenArea(gardenVertices, pixelsPerMetre).toFixed(2) }} m²</p>
    </div>
</template>