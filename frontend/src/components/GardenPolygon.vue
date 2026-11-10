<script setup>
defineProps({
    vertices: Array,
    linePoints: Array,
    finished: Boolean,
    previewLinePoints: Array,
    edgeLabels: Array,
    selectedEdgeIndex: Number,
    previewLabelPosition: Object,
    previewEdgeLength: Number,

    interactive: {
        type: Boolean,
        default: true
    },

    confirmed: {
        type: Boolean,
        default: false
    }
})

const emit= defineEmits([
    'vertex-click',
    'vertex-drag',
    'vertex-drag-start',
    'vertex-drag-end',
    'edge-label-click'
])
</script>



<template>
    <v-group :config="{listening: interactive}">
        <v-line :config="{
            points: linePoints,
            stroke:  'darkgreen',
            strokeWidth: 2,
            closed: finished,
            fill: confirmed ? 'rgba(144, 238, 144, 0.3)' : undefined,
            listening: false
        }" />
        <v-line :config="{
            points: previewLinePoints,
            stroke: 'lightGreen',
            strokeWidth: 2,
            dash: [6, 4],
            listening: false
        }" />
        <v-text
            v-for="(label, index) in edgeLabels"
            :key="index"
            @click="emit('edge-label-click', label.edgeIndex, $event)"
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
                fill: 'seagreen',
                listening: false
            }"
        />
        <v-circle
            v-for="(vertex, index) in vertices"
            :key="index"
            @click="emit('vertex-click', index, $event)"
            @dragmove="emit('vertex-drag', index, $event)"
            @dragstart="emit('vertex-drag-start')"
            @dragend="emit('vertex-drag-end')"
            :config="{
                x: vertex.x,
                y: vertex.y,
                radius: index === 0 ? 12 : 5,
                fill: index === 0 ? 'grey' : 'lightgrey',
                draggable: interactive
            }"
        />
    </v-group>
</template>
