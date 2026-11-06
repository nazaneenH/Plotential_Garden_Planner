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

    const snapStepPixels = pixelsPerMetre / 4

    const gardenWidthPixels = computed(() => {
        if (gardenVertices.value.length === 0){
            return 0
        }

        const xCoordinates = gardenVertices.value.map(vertex => vertex.x)

        const max = Math.max(...xCoordinates)
        const min = Math.min(...xCoordinates)

        return max - min

    })

    function handleStageClick(event){
        if (gardenFinished.value){
            return
        }

        const stage = event.target.getStage()
        const position = stage.getPointerPosition()

        const snappedPosition = snapPosition(position)
        gardenVertices.value.push(snappedPosition)

        console.log("selected coordinates:", snappedPosition)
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

    function snapPosition(position){
        const x = Math.round(position.x / snapStepPixels)* snapStepPixels
        const y = Math.round(position.y / snapStepPixels)* snapStepPixels
        return { x: x, y: y }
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
</template>

