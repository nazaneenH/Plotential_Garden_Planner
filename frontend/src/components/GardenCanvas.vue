<script setup>
import { ref, computed } from 'vue'

    const stageConfig = {width: 800, height: 500,}

    const gardenVertices = ref([])
    
    const linePoints = computed(() => gardenVertices.value.flatMap(vertex => [vertex.x, vertex.y]))

    const gardenFinished = ref(false)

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
</script>

<template>
    <v-stage :config="stageConfig" @click="handleStageClick"> 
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
                :config="{
                    x: vertex.x,
                    y: vertex.y,
                    radius: index === 0 ? 12 : 5,
                    fill: index === 0 ? 'orange' : 'pink',
                }"
            />

        </v-layer>
    </v-stage>

    <button @click="finishGarden"> Finish Garden</button>
</template>

