<script lang="ts">
  import { screen } from '../lib/screen.svelte.ts';
  let { kind, hero = false }: { kind: 'wide' | 'poster'; hero?: boolean } = $props();
  const w = $derived(kind === 'wide' ? screen.at.wide : screen.at.poster);
</script>

{#if hero}
  <div class="hero wait" style:min-height="{screen.at.home.wide.line + 17}px" style:padding-bottom="43px" style:margin-bottom="9px">
    <div class="sk" style="width:60%;height:var(--logo-max);border-radius:var(--r-card);margin-bottom:19px"></div>
    <div class="sk" style="width:70%;height:13px;margin-bottom:21px"></div>
    <div class="sk" style="height:13px;margin-bottom:4px"></div>
    <div class="sk" style="height:13px;width:80%;margin-bottom:12px"></div>
    <div class="sk" style="height:13px;width:60%"></div>
  </div>
{/if}
<div class="sec wait" style="padding-left:var(--G);overflow:hidden">
  <div class="sk" style="width:40%;height:var(--body-line);margin-bottom:22px"></div>
  <div style="display:flex;gap:var(--M)">
    {#each { length: 4 } as _, k (k)}
      <div style="flex:none;width:{w}px">
        <div class="sk" style="aspect-ratio:{kind === 'wide' ? '16/9' : '2/3'};border-radius:{kind === 'wide' ? 13 : 6}px"></div>
        <div class="sk" style="width:70%;height:13px;margin:10px 0 {kind === 'wide' ? 19 : 2}px"></div>
      </div>
    {/each}
  </div>
</div>
