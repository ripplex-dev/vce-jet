<script lang="ts">
  import { onMount } from "svelte";

  let sceneHost: HTMLDivElement;

  onMount(() => {
    let dispose = () => {};

    void import("$lib/cnJetScene").then(async ({ mountCnJetScene }) => {
      dispose = await mountCnJetScene(sceneHost);
    });

    return () => {
      dispose();
    };
  });
</script>

<svelte:head>
  <title>vce-jet</title>
</svelte:head>

<div class="page-shell">
  <div class="scene-host" bind:this={sceneHost}></div>
</div>

<style>
  .page-shell {
    width: 100%;
    height: 100vh;
    overflow: hidden;
    background: #02050c;
  }

  .scene-host {
    width: 100%;
    height: 100%;
  }
</style>
