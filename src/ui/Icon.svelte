<script lang="ts">
  import { ICONS, type IconName } from '../lib/icons.ts';
  let { name, size = 17, fill = 'none' }: { name: IconName; size?: number; fill?: string } = $props();
</script>

<svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" {fill} stroke="currentColor" stroke-width="2"
  stroke-linecap="round" stroke-linejoin="round" style="flex:none">{@html ICONS[name]}</svg>
