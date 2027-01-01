<script setup lang="ts">
/** The product shows an agent's brand color only on the chosen or highlighted menu row. */
defineProps<{ icon: string; color?: boolean }>();
</script>
<template>
  <img v-if="color" :src="icon" alt="" />
  <i v-else class="memoh-agent-mark" :style="{ '--mark': `url('${icon}')` }" />
</template>
