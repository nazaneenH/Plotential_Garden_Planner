<script setup>
import { computed } from 'vue'

const props = defineProps({
    vertices: {
        type: Array,
        required: true
    },
    finished: {
        type: Boolean,
        default: false
    },
    mousePosition:{
        type: Object,
        default: null
    },
    pixelsPerMetre: {
        type: Number,
        required: true
    }
})

const emit = defineEmits(['finish'])

const linePoints = computed(() => props.vertices.flatMap(vertex => [vertex.x, vertex.y]))
const previewLinePoints = computed(() => {
    if (props.finished || !props.mousePosition || props.vertices.length === 0){
        return []
    }
    const last = props.vertices.at(-1)
    return [last.x, last.y, props.mousePosition.x, props.mousePosition.y]
})

const edgeLabels = computed (() => {
    const labels = []
    const vertices = props.vertices
    
    for (let i = 0; i < vertices.length -1; i++){
        labels.push(createEdgeLabel(vertices[i], vertices[i+1]))
    }

    if(props.finished && vertices.length >= 3){
        labels.push(createEdgeLabel(vertices.at(-1), vertices[0]))
    }

    return labels.filter(label => label !== null)
})

const previewLabel = computed(() => {
    if (previewLinePoints.value.length !== 4){
        return null
    }
    return createEdgeLabel(props.vertices.at(-1), props.mousePosition)
})

function createEdgeLabel(start, end){
    const dx = end.x - start.x
    const dy = end.y - start.y
    const distance = Math.hypot(dx, dy)

    if (distance === 0){
        return null
    }

    const normalX = dy / distance
    const normalY = -dx / distance

    return { 
        x: (start.x + end.x) / 2 + normalX * 20,
        y: (start.y + end.y) / 2 + normalY * 20,
        lengthM: distance / props.pixelsPerMetre
    }
}

function handleVertexClick(index, event){
    event.cancelBubble = true
    if (index === 0 && !props.finished && props.vertices.length >= 3){
        emit('finish')
    }
}
</script>


<template>
    <v-group>
        <v-line :config="{
            points: linePoints,
            stroke: 'grey',
            strokeWidth: 2,
            closed: finished,
            fill: finished ? 'rgba(128, 128, 128, 0.2)' : undefined,
            listening: false
        }"/>
        <v-line :config="{
            points: previewLinePoints,
            stroke: 'darkgrey',
            strokeWidth: 2,
            dash: [6, 4],
            listening: false
        }" />
        <v-text 
            v-for="(label, index) in edgeLabels"
            :key="index"
            :config="{
                x: label.x,
                y: label.y,
                offsetX: 40,
                offsetY: 8,
                text: label.lengthM.toFixed(2) + ' m',
                width: 80, 
                align: 'center',
                fontSize: 14,
                fill: 'dimgray',
                listening: false
            }"
        />
        <v-text 
            v-if="previewLabel"
            :config="{
                x: previewLabel.x,
                y: previewLabel.y,
                offsetX: 40,
                offsetY: 8,
                text: previewLabel.lengthM.toFixed(2) + ' m',
                width: 80,
                align: 'center',
                fontSize: 14,
                fill: 'darkGrey',
                listening: false
            }"
        />
        <v-circle
            v-for="(vertex, index) in vertices"
            :key="index"
            @click="handleVertexClick(index, $event)"
            :config="{
                x: vertex.x,
                y: vertex.y,
                radius: index === 0 ? 9:5,
                fill: index === 0 ? 'dimgray' : 'grey',
                listening: !finished
            }"
        />
    </v-group>
</template>