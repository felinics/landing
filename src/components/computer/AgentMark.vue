<script setup lang="ts">
/** Agent logos are always drawn in one neutral color, whatever the source file uses. */
defineProps<{ icon: string }>();
</script>
<template>
  <i class="memoh-agent-mark" :style="{ '--mark': `url('${icon}')` }" />
</template>
