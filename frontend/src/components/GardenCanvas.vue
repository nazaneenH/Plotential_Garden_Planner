<script setup>
import { VISUAL_OVERLAP_TOLERANCE, hasSelfIntersection, calcGardenArea} from '../utils/polygonGeometry'
import { ref, computed, nextTick } from 'vue'
import GardenPolygon from './GardenPolygon.vue'
import ObstaclePolygon from './ObstaclePolygon.vue'


    const stageConfig = {width: 800, height: 500,}
    const gardenVertices = ref([])
    const linePoints = computed(() => gardenVertices.value.flatMap(vertex => [vertex.x, vertex.y]))
    const gardenFinished = ref(false)
    const gardenConfirmed = ref(false)
    const pixelsPerMetre = 40
    const mousePosition = ref(null)
    const isDraggingVertex = ref(false)
    const selectedEdgeIndex = ref(null)
    const newEdgeLengthMetres = ref(null)
    const edgeLengthInput = ref(null)
    const gardenError = ref('')

    const drawingMode = ref('garden')
    const obstacles = ref([])
    const currentObstacleVertices = ref([])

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
        if (drawingMode.value === 'obstacle'){
            const stage = event.target.getStage()
            const position = stage.getPointerPosition()

            if (position){
                currentObstacleVertices.value.push({x: position.x, y:position.y})
            }
            return
        }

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

        if (hasSelfIntersection(gardenEdges.value, VISUAL_OVERLAP_TOLERANCE, gardenFinished.value)) {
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

        if (calcGardenArea(gardenVertices.value, pixelsPerMetre) <= 0){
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

    function confirmGarden(){
        if (!gardenFinished.value || gardenConfirmed.value){
            return
        }

        cancelEdgeEdit()
        gardenConfirmed.value= true
        gardenError.value= ''
    }

    function clearGarden(){
        gardenVertices.value = []
        gardenFinished.value = false
        selectedEdgeIndex.value = null
        gardenError.value = ''

        obstacles.value = []
        currentObstacleVertices.value = []
        drawingMode.value = 'garden'

        gardenConfirmed.value = false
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

        if (hasSelfIntersection(gardenEdges.value,VISUAL_OVERLAP_TOLERANCE, gardenFinished.value) || 
        (gardenFinished.value && calcGardenArea(gardenVertices.value, pixelsPerMetre) <= 0)){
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

        if (hasSelfIntersection(gardenEdges.value, VISUAL_OVERLAP_TOLERANCE, gardenFinished.value) ||
        (gardenFinished.value && calcGardenArea(gardenVertices.value, pixelsPerMetre) <= 0)){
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


    function startObstacleDrawing(){
        if (!gardenConfirmed.value){
            gardenError.value = 'Finish drawing the garden boundary first'
            return
        }

        currentObstacleVertices.value = []
        drawingMode.value = 'obstacle'
        gardenError.value = ''
    }

    function cancelObstacleDrawing(){
        currentObstacleVertices.value=[]
        drawingMode.value = 'garden'
        gardenError.value= ''
    }
    
    function finishObstacle(){
        if (drawingMode.value !== 'obstacle'){
            return
        }
        const vertices = currentObstacleVertices.value

        if (vertices.length < 3){
            gardenError.value = 'An obstacle needs at least three vertices'
            return
        }

        if (calcGardenArea(vertices, pixelsPerMetre) <= 0){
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

        obstacles.value.push({
            vertices: vertices.map(vertex => ({ ...vertex  })) 
        })
        
        currentObstacleVertices.value = []
        drawingMode.value = 'garden'
        gardenError.value = ''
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
                <GardenPolygon
                    :vertices="gardenVertices"
                    :line-points="linePoints"
                    :finished="gardenFinished"
                    :preview-line-points="previewLinePoints"
                    :edge-labels="edgeLabels"
                    :selected-edge-index="selectedEdgeIndex"
                    :preview-label-position="previewLabelPosition"
                    :preview-edge-length="previewEdgeLength"
                    :interactive="!gardenConfirmed && drawingMode !== 'obstacle'"
                    :confirmed="gardenConfirmed"
                    @vertex-click="handleVertexClick"
                    @vertex-drag="handleVertexDrag"
                    @vertex-drag-start="handleVertexDragStart"
                    @vertex-drag-end="handleVertexDragEnd"
                    @edge-label-click="handleEdgeLabelClick"
                />
                <ObstaclePolygon 
                    v-for="(obstacle, index) in obstacles"
                    :key="index"
                    :vertices="obstacle.vertices"
                    :finished="true"
                    :pixels-per-metre="pixelsPerMetre"
                />
                <ObstaclePolygon
                    v-if="drawingMode === 'obstacle'"
                    :vertices="currentObstacleVertices"
                    :finished="false"
                    :mouse-position="mousePosition"
                    :pixels-per-metre="pixelsPerMetre"
                    @finish="finishObstacle"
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
    

    <button v-if="!gardenFinished" :disabled="gardenVertices.length < 3" @click="finishGarden"> Close Garden</button>
    <button v-if="gardenFinished && !gardenConfirmed" @click="confirmGarden">Confirm Garden</button>
    <button @click="clearGarden"> Clear Garden</button>
    <button @click="startObstacleDrawing" :disabled="!gardenConfirmed || drawingMode === 'obstacle'">Add Obstacle</button>
    <button v-if="drawingMode === 'obstacle'" @click="cancelObstacleDrawing">Cancel Obstacle</button>
    <p v-if="gardenError" style="color: red;">{{ gardenError }}</p>

    <p>Garden area: {{ calcGardenArea(gardenVertices, pixelsPerMetre).toFixed(2) }} m²</p>
    </div>
</template>