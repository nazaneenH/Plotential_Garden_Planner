<script setup>
import { ref, computed, nextTick } from 'vue'

    const stageConfig = {width: 800, height: 500,}
    const gardenVertices = ref([])
    const linePoints = computed(() => gardenVertices.value.flatMap(vertex => [vertex.x, vertex.y]))
    const gardenFinished = ref(false)
    const pixelsPerMetre = 40
    const GEOMETRY_EPSILON = 1e-9
    const VISUAL_OVERLAP_TOLERANCE = 4
    const mousePosition = ref(null)
    const isDraggingVertex = ref(false)
    const selectedEdgeIndex = ref(null)
    const newEdgeLengthMetres = ref(null)
    const edgeLengthInput = ref(null)
    const gardenError = ref('')

    const verticalGridPositions = Array.from({length: Math.floor(stageConfig.width / pixelsPerMetre) + 1}, (_, index) => index * pixelsPerMetre)
    const horizontalGridPositions = Array.from({length: Math.floor(stageConfig.height / pixelsPerMetre) + 1}, (_, index) => index * pixelsPerMetre)

    const gardenEdges = computed(() => {
        const edges = []
        for(let i=0; i < gardenVertices.value.length-1; i++){
            const start = gardenVertices.value[i]
            const end = gardenVertices.value[i+1]

            const lengthM = Math.hypot(end.x - start.x, end.y - start.y) / pixelsPerMetre

            
            edges.push({start, end, lengthM})
        }
        if (gardenFinished.value && gardenVertices.value.length >= 3){
            const start = gardenVertices.value[gardenVertices.value.length-1]
            const end = gardenVertices.value[0]

            const lengthM = Math.hypot(end.x - start.x, end.y - start.y) / pixelsPerMetre
            edges.push({start, end, lengthM})
        }
        return edges
    })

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

            const normalX = dy / distance
            const normalY = -dx /distance

            const midpointX = (start.x + end.x) / 2
            const midpointY = (start.y + end.y) / 2

            const labelX = midpointX + normalX * 20
            const labelY = midpointY + normalY * 20

            labels.push({edgeIndex: index, labelX, labelY, lengthM: edge.lengthM})
        }
        return labels
    })

    const previewLinePoints = computed(() => {
        if (gardenFinished.value || mousePosition.value === null || gardenVertices.value.length === 0 || isDraggingVertex.value || selectedEdgeIndex.value !== null){
            return []
        }
        const lastVertex = gardenVertices.value[gardenVertices.value.length-1]
        return [lastVertex.x, lastVertex.y, mousePosition.value.x, mousePosition.value.y]
    })

    const previewEdgeLength = computed(() => {
        if (previewLinePoints.value.length !== 4){
            return 0
        }
        const [x1, y1, x2, y2] = previewLinePoints.value
        
        const distance = Math.hypot(x2-x1, y2-y1)
        const lengthM = distance / pixelsPerMetre
        
        return lengthM
    })

    const previewLabelPosition = computed(() => {
        if (previewLinePoints.value.length !== 4){
            return null
        }
        const [x1, y1, x2, y2] = previewLinePoints.value

        const dx = x2 - x1 
        const dy = y2 - y1

        const distance = Math.hypot(dx, dy)
        if (distance === 0){
            return null
        }
        
        const normalX = dy / distance
        const normalY = -dx / distance

        const midpointX = (x1 + x2) / 2
        const midpointY = (y1 + y2) / 2

        const labelX = midpointX + normalX * 20
        const labelY = midpointY + normalY * 20

        return {labelX, labelY}
    })

    const selectedEdgeLabel = computed(() => {
        if (selectedEdgeIndex.value === null){
            return null
        }
        
        return edgeLabels.value.find(label => label.edgeIndex === selectedEdgeIndex.value) ?? null
    })

    function handleStageClick(event){
        if (gardenFinished.value){
            return
        }

        if (selectedEdgeIndex.value !== null){
            cancelEdgeEdit()
        }

        const stage = event.target.getStage()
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

        if (hasSelfIntersection(VISUAL_OVERLAP_TOLERANCE)) {
            gardenVertices.value.pop()
            gardenError.value = 'Point will create an invalid garden boundary.'   
        }
    }

    function handleStageMouseMove(event){
        const stage = event.target.getStage()
        const position = stage.getPointerPosition()
        mousePosition.value = position
    }

    function handleVertexClick(index, event){
        event.cancelBubble = true

        if (index === 0 && gardenVertices.value.length >= 3){
            finishGarden()
        }
    }

    function finishGarden(){
        gardenError.value = ''

        if (gardenVertices.value.length < 3){
            return
        }

        if (calcGardenArea() <= 0){
            gardenError.value = 'Garden must have a non-zero area'
            return
        }

        gardenFinished.value = true

        if (hasSelfIntersection(VISUAL_OVERLAP_TOLERANCE)){
            gardenFinished.value = false
            gardenError.value = 'Garden edges cannot cross each other.'
            return
        }
    }

    function clearGarden(){
        gardenVertices.value = []
        gardenFinished.value = false
        selectedEdgeIndex.value = null
        gardenError.value = ''
    }

    function handleVertexDrag(index, event){
        const position = event.target.position()
        if (!isPointInsideCanvas(position.x, position.y)){
            event.target.position({
                x: gardenVertices.value[index].x,
                y: gardenVertices.value[index].y
            })
            return
        }

        if (gardenVertices.value.length > 0){
            for (const [vertexIndex, vertex] of gardenVertices.value.entries()){
                if (vertexIndex === index){
                    continue
                }

                const distance = Math.hypot(position.x - vertex.x, position.y - vertex.y)
                
                const currentRadius = index === 0 ? 12 : 5
                const otherRadius = vertexIndex === 0 ? 12 : 5 
                const minimumDistance = currentRadius + otherRadius
                if (distance < minimumDistance){
                    event.target.position({
                        x: gardenVertices.value[index].x,
                        y: gardenVertices.value[index].y
                    })
                    return
                }
            }
        }
        const oldX = gardenVertices.value[index].x
        const oldY = gardenVertices.value[index].y

        gardenVertices.value[index].x = position.x
        gardenVertices.value[index].y = position.y

        if (hasSelfIntersection(VISUAL_OVERLAP_TOLERANCE) || 
        (gardenFinished.value && calcGardenArea() <= 0)){
            gardenVertices.value[index].x = oldX
            gardenVertices.value[index].y = oldY
            event.target.position({
                x: oldX,
                y: oldY
            })
        }
    }

    function handleVertexDragStart(){
        isDraggingVertex.value = true
    }

    function handleVertexDragEnd(){
        isDraggingVertex.value = false
    }

    async function handleEdgeLabelClick(index, event){
        event.cancelBubble = true
        selectedEdgeIndex.value = index
        newEdgeLengthMetres.value = Number(gardenEdges.value[index].lengthM.toFixed(2))

        await nextTick()
        edgeLengthInput.value?.select()
    }

    function cancelEdgeEdit(){
        selectedEdgeIndex.value = null
        newEdgeLengthMetres.value = null
    }

    function applyEdgeLength(){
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

        const newLengthPixels = newLength * pixelsPerMetre
        const scale = newLengthPixels / distance

        const newX = start.x + dx * scale
        const newY = start.y + dy * scale

        if (!isPointInsideCanvas(newX, newY)){
            cancelEdgeEdit()
            return
        }

        const endIndex = gardenVertices.value.indexOf(end)

        for (const [vertexIndex, vertex] of gardenVertices.value.entries()){
            if (vertex === end){
                continue
            }

            const newDistance = Math.hypot(newX - vertex.x, newY - vertex.y)

            const currentRadius = endIndex === 0 ? 12 : 5
            const otherRadius = vertexIndex === 0 ? 12 : 5 

            const minimumDistance = currentRadius + otherRadius

            if (newDistance < minimumDistance){
                cancelEdgeEdit()
                return
            }
        }
        
        const oldX = end.x
        const oldY = end.y

        end.x = newX
        end.y = newY

        if (hasSelfIntersection(VISUAL_OVERLAP_TOLERANCE) ||
        (gardenFinished.value && calcGardenArea() <= 0)){
            end.x = oldX
            end.y = oldY
            cancelEdgeEdit()
            return 
        }
        cancelEdgeEdit()

    }

    function isPointInsideCanvas(x, y){
        if (!Number.isFinite(x) || !Number.isFinite(y)){
            return false
        }
        if (0 <= x && x <= stageConfig.width && 0<= y && y <= stageConfig.height){
            return true
        }
        return false
    }

    //used to check point c's orientation given edge a->b
    function orientation(a, b, c){
        const result = ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))
        return result
    }

    function segmentsIntersect(a, b, c, d){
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

    function isPointOnSegment(a, b, p){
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

    function hasSelfIntersection(tolerance = GEOMETRY_EPSILON){
        const edges = gardenEdges.value
        for (let i = 0; i <  edges.length; i++){
            for (let j = i+1; j < edges.length; j++){
                if (j === i + 1){
                    if (adjacentEdgesOverlap(edges[i].start, edges[i].end, edges[j].end, tolerance)){
                        return true
                    }
                    continue
                }
                if (gardenFinished.value && i === 0 && j === edges.length - 1){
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

    function adjacentEdgesOverlap(a,b,c, tolerance = VISUAL_OVERLAP_TOLERANCE){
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

    function isCollinear(a,b,c){
        const lengthAB = Math.hypot(b.x - a.x, b.y - a.y)
        if (lengthAB === 0){
            return false
        }

        const perpendicularDistance = Math.abs(orientation(a, b, c))/lengthAB
        
        return perpendicularDistance <= GEOMETRY_EPSILON
    }

    function orientationSign(a, b, c){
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

    function calcGardenArea(){
        const vertices = gardenVertices.value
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

</script>

<template>
    <div style="position: relative; display: inline-block;">
        <v-stage :config="stageConfig" @click="handleStageClick" @mousemove="handleStageMouseMove"> 
            <v-layer>
                <v-line 
                    v-for="(x, index) in verticalGridPositions"
                        :key = "'v-' + index"
                        :config="{
                            points: [x, 0, x, stageConfig.height],
                            stroke: 'lightgrey',
                            strokeWidth: 1,
                            listening: false
                        }"
                />
                <v-line
                    v-for="(y, index) in horizontalGridPositions"
                        :key = "'h-' + index"
                        :config="{
                            points: [0, y, stageConfig.width, y],
                            stroke: 'lightgrey',
                            strokeWidth: 1,
                            listening: false
                        }"
                />
            </v-layer>
            <v-layer>
                <v-line :config="{
                    points: linePoints,
                    stroke: 'blue',
                    strokeWidth: 2,
                    closed: gardenFinished
                }"
                />
                <v-line :config="{
                    points: previewLinePoints,
                    stroke: 'lightblue',
                    strokeWidth: 2,
                    dash: [6, 4],
                    listening: false,
                }"
                />
                <v-text
                    v-for="(label, index) in edgeLabels"
                    :key="index"
                    @click="handleEdgeLabelClick(label.edgeIndex, $event)"
                    :config="{
                        x: label.labelX,
                        y: label.labelY,
                        offsetX: 40, 
                        offsetY: 8,
                        text: label.lengthM.toFixed(2) + ' m',
                        width: 80,
                        align: 'center',
                        fontSize: 14,
                        fill: 'black',
                        listening: true,
                        visible: selectedEdgeIndex !== label.edgeIndex
                    }"
                />
                <v-text
                    v-if="previewLabelPosition"
                    :config="{
                        x: previewLabelPosition.labelX,
                        y: previewLabelPosition.labelY,
                        offsetX: 40,
                        offsetY: 8,
                        text: previewEdgeLength.toFixed(2) + ' m',
                        width: 80,
                        align: 'center',
                        fontSize: 14,
                        fill: 'steelblue',
                        listening: false,
                    }"
                />
                <v-circle
                    v-for="(vertex, index) in gardenVertices"
                        :key="index"
                        @click="handleVertexClick(index, $event)"
                        @dragmove="handleVertexDrag(index, $event)"
                        @dragstart="handleVertexDragStart"
                        @dragend="handleVertexDragEnd"
                        :config="{
                            x: vertex.x,
                            y: vertex.y,
                            radius: index === 0 ? 12 : 5,
                            fill: index === 0 ? 'orange' : 'pink',
                            draggable: true,
                        }"
                />

            </v-layer>
        </v-stage>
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
    

    <button @click="finishGarden"> Connect Garden</button>
    <button @click="clearGarden"> Clear Garden</button>
    <p v-if="gardenError" style="color: red;">{{ gardenError }}</p>

    <p>Garden area: {{ calcGardenArea().toFixed(2) }} m²</p>
    </div>
</template>

