<script lang="ts">
  import { screen } from '../lib/screen.svelte.ts';
  let { kind, hero = false, pill = false }: { kind: 'wide' | 'poster' | 'cast'; hero?: boolean; /** A season's pill in the heading's place. */ pill?: boolean } = $props();
  const w = $derived(kind === 'wide' ? screen.at.wide : kind === 'cast' ? screen.at.cast : screen.at.poster);
  const shape = $derived({ wide: 'aspect-ratio:16/9;border-radius:var(--r-card)', cast: 'aspect-ratio:1;border-radius:50%', poster: 'aspect-ratio:2/3;border-radius:var(--r-poster)' }[kind]);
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
  {#if pill}<div class="sk" style="width:84px;height:var(--pill);border-radius:var(--pill-r);margin-bottom:var(--S)"></div>
  {:else}<div class="sk" style="width:40%;height:var(--body-line);margin-bottom:22px"></div>{/if}
  <div style="display:flex;gap:var(--M)">
    {#each { length: 4 } as _, k (k)}
      <div style="flex:none;width:{w}px">
        <div class="sk" style={shape}></div>
        <div class="sk" style="width:70%;height:13px;margin:10px 0 {kind === 'poster' ? 2 : 19}px"></div>
      </div>
    {/each}
  </div>
</div>
