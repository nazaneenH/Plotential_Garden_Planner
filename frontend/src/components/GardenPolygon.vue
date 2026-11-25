<script setup>
//passed from the garden editor to control polygon
const props = defineProps({
    vertices: Array,
    linePoints: Array,
    finished: Boolean,
    previewLinePoints: Array,
    edgeLabels: Array,
    selectedEdgeIndex: Number,
    previewLabelPosition: Object,
    previewEdgeLength: Number,
    canvasWidth: Number,
    canvasHeight: Number,

    interactive: {
        type: Boolean,
        default: true
    },

    confirmed: {
        type: Boolean,
        default: false
    },
    showMeasurements: {
        type: Boolean,
        default: false
    },
    sunlightActive: {
        type: Boolean,
        default: false
    },
    boundaryLine: {
        type: String,
        default: 'darkgreen'
    }
})

//events emitted to the parent component when the user interacts with the garden
const emit= defineEmits([
    'vertex-click',
    'vertex-drag',
    'vertex-drag-start',
    'vertex-drag-end',
    'edge-label-click',
    'move'
])

function boundGardenDrag(position){
    if (!props.finished || props.confirmed || props.vertices.length === 0){
        return position
    }
    const xs = props.vertices.map(vertex => vertex.x)
    const ys = props.vertices.map(vertex => vertex.y)

    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)

    return {x: Math.max(-minX, Math.min(position.x, props.canvasWidth - maxX)),
        y: Math.max(-minY, Math.min(position.y, props.canvasHeight - maxY))
    }
}

function handleGardenDragEnd(event){
    if (event.target !== event.currentTarget){
        return
    }

    const group = event.target
    const {x, y} = group.position()

    group.position({x:0, y: 0})
    emit('move', {dx: x, dy: y})
}
</script>



<template>
    <!-- groups the garden elements and disables interactions when editing is not allowed-->
    <v-group 
    @dragend="handleGardenDragEnd"
    :config="{listening: interactive, draggable: finished && interactive &&  !confirmed, dragBoundFunc: boundGardenDrag}">
        <!--garden boundary and fill when confirmed-->
        <v-line :config="{
            points: linePoints,
            stroke:  boundaryLine,
            strokeWidth: 2,
            closed: finished,
            fill: confirmed ? (sunlightActive ? undefined : 'rgba(144, 238, 144, 0.3)') : (finished ? 'rgba(144, 238, 144, 0.15)' : undefined),
            listening: finished && interactive
        }" />
        <!--dashed line for edge preview-->
        <v-line :config="{
            points: previewLinePoints,
            stroke: 'lightGreen',
            strokeWidth: 2,
            dash: [6, 4],
            listening: false
        }" />
        <template v-if="!confirmed || showMeasurements">
        <!-- displays the edge length labels, hides them when being edited-->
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
        </template>
        <!--displays length of preview edge-->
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
        <!--draws draggable vertices, first vertex is larger-->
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
                draggable: interactive,
                visible: !confirmed
            }"
        />
    </v-group>
</template>
