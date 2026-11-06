<script setup>
import { ref, computed } from 'vue'

    const stageConfig = {width: 800, height: 500,}

    const gardenVertices = ref([])
    
    const linePoints = computed(() => gardenVertices.value.flatMap(vertex => [vertex.x, vertex.y]))

    const gardenFinished = ref(false)

    const gardenWidthMetres = ref(null)

    const pixelsPerMetre = 40

    const verticalGridPositions = Array.from({length: Math.floor(stageConfig.width / pixelsPerMetre) + 1}, (_, index) => index * pixelsPerMetre)

    const horizontalGridPositions = Array.from({length: Math.floor(stageConfig.height / pixelsPerMetre) + 1}, (_, index) => index * pixelsPerMetre)

    const gardenWidthPixels = computed(() => {
        if (gardenVertices.value.length === 0){
            return 0
        }

        const xCoordinates = gardenVertices.value.map(vertex => vertex.x)

        const max = Math.max(...xCoordinates)
        const min = Math.min(...xCoordinates)

        return max - min

    })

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

        for (const edge of gardenEdges.value){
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

            labels.push({labelX, labelY, lengthM: edge.lengthM})
        }
        return labels
    })

    function handleStageClick(event){
        if (gardenFinished.value){
            return
        }

        const stage = event.target.getStage()
        const position = stage.getPointerPosition()

        gardenVertices.value.push(position)

        console.log("selected coordinates:", position)
        console.log("selected vertices:", gardenVertices.value)
    }

    function handleVertexClick(index, event){
        console.log("Vertex clicked", index)
        event.cancelBubble = true

        if (index === 0 && gardenVertices.value.length >= 3){
            finishGarden()
        }
    }

    function finishGarden(){
        if (gardenVertices.value.length >= 3){
            gardenFinished.value = true
        }
    }

    function clearGarden(){
        gardenVertices.value = []
        gardenFinished.value = false
    }

    function handleVertexDrag(index, event){
        const position = event.target.position()
        gardenVertices.value[index].x = position.x
        gardenVertices.value[index].y = position.y
        console.log(index, position)
    }

</script>

<template>
    <v-stage :config="stageConfig" @click="handleStageClick"> 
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
            <v-text
                v-for="(label, index) in edgeLabels"
                :key="index"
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
                    listening: false,
                }"
            />
            <v-circle
                v-for="(vertex, index) in gardenVertices"
                    :key="index"
                    @click="handleVertexClick(index, $event)"
                    @dragmove="handleVertexDrag(index, $event)"
                    :config="{
                        x: vertex.x,
                        y: vertex.y,
                        radius: index === 0 ? 12 : 5,
                        fill: index === 0 ? 'orange' : 'pink',
                        draggable: gardenFinished,
                    }"
            />

        </v-layer>
    </v-stage>

    <button @click="finishGarden"> Finish Garden</button>
    <button @click="clearGarden"> Clear Garden</button>

    <label for="garden-width">Garden width (metres):</label>
    <input
        id="garden-width"
        type="number"
        min="0.01"
        step="0.01"
        v-model.number="gardenWidthMetres"
    />

    <p>Drawn garden width: {{ gardenWidthPixels }} pixels</p>
    <p v-for="(edge, index) in gardenEdges" :key="index">
        Edge {{ index + 1 }}: {{  edge.lengthM.toFixed(2) }} m
    </p>
</template>

