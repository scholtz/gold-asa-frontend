<script setup lang="ts">
import getIPFSUrl from '@/scripts/ipfs/getIPFSUrl'

const props = defineProps<{
  src: string
  alt: string
  class?: string
  style?: any
}>()

function getPicture() {
  return getIPFSUrl(props.src)
}
</script>
<template>
  <img
    :src="getPicture()"
    :alt="props.alt"
    :class="props.class"
    :style="props.style"
    loading="lazy"
  />
</template>
