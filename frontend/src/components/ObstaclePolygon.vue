<script setup>
import { ref, computed } from 'vue'

//props passed from editor to control drawing + interaction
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
    },
    selected: {
        type: Boolean,
        default: false
    },
    selectable: {
        type: Boolean,
        default: true
    },
    showMeasurements: {
        type: Boolean, 
        default: true
    },
    confirmed: {
        type: Boolean,
        default: false
    }
})

//events emitted to the parent component when the user interacts with the obstacles
const emit = defineEmits([
    'finish', 
    'select', 
    'vertex-drag',
    'edge-label-click',
    'move'
])
const isDraggingVertex = ref(false)

const linePoints = computed(() => props.vertices.flatMap(vertex => [vertex.x, vertex.y])) //converts into coordinate format

//draws preview line
const previewLinePoints = computed(() => {
    if (props.finished || isDraggingVertex.value || !props.mousePosition || props.vertices.length === 0){
        return []
    }
    const last = props.vertices.at(-1)
    return [last.x, last.y, props.mousePosition.x, props.mousePosition.y]
})

//creates edge length labels for each obstacle edge
const edgeLabels = computed (() => {
    if (!props.showMeasurements){
        return []
    }

    const labels = []
    const vertices = props.vertices
    
    for (let i = 0; i < vertices.length -1; i++){
        const label = createEdgeLabel(vertices[i], vertices[i+1])
        if (label){
            labels.push({...label, edgeIndex: i})
        }
    }

    if(props.finished && vertices.length >= 3){
        const label = createEdgeLabel(vertices.at(-1), vertices[0])
        if (label){
            labels.push({...label, edgeIndex: vertices.length -1})
        }
    }

    return labels
})

//calculates length for preview line
const previewLabel = computed(() => {
    if (previewLinePoints.value.length !== 4){
        return null
    }
    return createEdgeLabel(props.vertices.at(-1), props.mousePosition)
})

//creates edges length and puts it perpendicular to edge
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

//closes obstacle polygon when first vertex is clicked
function handleVertexClick(index, event){
    event.cancelBubble = true
    if (index === 0 && !props.finished && props.vertices.length >= 3){
        emit('finish')
    }else if (props.finished && props.selectable){
        emit('select')
    }
}

//obstacle can be selected when finished
function handlePolygonClick(event){
    if (!props.finished || !props.selectable){
        return
    }
    event.cancelBubble = true
    emit('select')
}

//notifies parent when obstacle edge is selected
function handleEdgeLabelClick(label, event){
    if (props.finished && !props.selectable){
        return
    }
    event.cancelBubble = true
    emit('edge-label-click', label)
}

//resets visual position and sends movement request to parent
function handleGroupDragEnd(event){
    if (event.target !== event.currentTarget){
        return
    }

    const group = event.target
    const{ x, y } = group.position()
    group.position({x: 0, y: 0})
    if (!props.finished || !props.selectable || !props.selected){
        return
    }

    emit('move', { dx: x, dy: y})
}

</script>


<template>
    <!--groups obstacle elements and lets the selected obstacle be dragged-->
    <v-group @dragend="handleGroupDragEnd" :config="{draggable: finished && selectable && selected}">
        <!--draws the obstacle boundary, highlights when it is selected-->
        <v-line 
        @click="handlePolygonClick"
        :config="{
            points: linePoints,
            stroke: selected ? 'red' : 'grey',
            strokeWidth: selected ? 3 : 2,
            closed: finished,
            fill: finished ? 'rgba(128, 128, 128, 0.2)' : undefined,
            listening: finished && selectable
        }"/>
        <!--displays preview line-->
        <v-line :config="{
            points: previewLinePoints,
            stroke: 'darkgrey',
            strokeWidth: 2,
            dash: [6, 4],
            listening: false
        }" />
        <!--displays length label-->
        <v-text 
            v-for="(label, index) in edgeLabels"
            :key="label.edgeIndex"
            @click="handleEdgeLabelClick(label, $event)"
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
                listening: !finished || selectable
            }"
        />
        <!--shows length of preview line-->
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
        <!--draws obstacle vertices, first vertex is larger-->
        <v-circle
            v-for="(vertex, index) in vertices"
            :key="index"
            @click="handleVertexClick(index, $event)"
            @dragmove="emit('vertex-drag', index, $event)"
            @dragstart="isDraggingVertex = true"
            @dragend="isDraggingVertex = false"
            :config="{
                x: vertex.x,
                y: vertex.y,
                radius: index === 0 ? 9:5,
                fill: index === 0 ? 'dimgray' : 'grey',
                listening: !finished || selectable,
                draggable: !finished || selectable,
                visible: !confirmed
            }"
        />
    </v-group>
</template>