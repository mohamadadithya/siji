<script lang="ts" module>
  // Line drawings on a 24 px grid, in the same thick round stroke as the menu and music icons.
  const paths = {
    add: 'M12 5 V19 M5 12 H19',
    again: 'M19 12 a7 7 0 1 1 -2.2 -5.1 M17.5 3 V7.5 H13',
    bolt: 'M13 3 L6 13.5 H11.5 L10.5 21 L18 10 H12.5 Z',
    bot: 'M5 9 H19 V19.5 H5 Z M12 9 V4.5 M9.3 13 V15 M14.7 13 V15 M2.5 13 V15.5 M21.5 13 V15.5',
    brave:
      'M12 21 c-4 0 -6.5 -2.6 -6.5 -6.2 c0 -4.4 4.5 -5.8 4.5 -11.3 c4 2 4.6 5 4.4 7 c1 -.4 1.6 -1.3 1.8 -2.3 c1.6 1.7 2.3 4 2.3 6.4 c0 3.8 -2.5 6.4 -6.5 6.4 Z',
    call: 'M4 10 V14 H7.5 L15 18.5 V5.5 L7.5 10 Z M18.5 9 a4.5 4.5 0 0 1 0 6 M8.5 14.5 L10 20',
    catch:
      'M12 4 a8 8 0 1 0 0.1 0 M12 9 a3 3 0 1 0 0.1 0 M12 1.8 V5 M12 19 V22.2 M1.8 12 H5 M19 12 H22.2',
    check: 'M4.5 12.5 L10 18 L19.5 6.5',
    close: 'M6 6 L18 18 M18 6 L6 18',
    door: 'M13 4 H19 V20 H13 M3.5 12 H14 M10 8 L14 12 L10 16',
    download: 'M12 4 V15 M7 10.5 L12 15.5 L17 10.5 M4.5 20 H19.5',
    draw: 'M6 3.5 H14 V13 M6 3.5 V14.5 H10 M17 11 V20.5 M12.5 16 L17 20.5 L21.5 16',
    edit: 'M5 19 L6 14.5 L16 4.5 L19.5 8 L9.5 18 Z M13.5 7 L17 10.5',
    exit: 'M11 4 H5 V20 H11 M10 12 H20.5 M16.5 8 L20.5 12 L16.5 16',
    eye: 'M2.5 12 C6 6 18 6 21.5 12 C18 18 6 18 2.5 12 Z M12 9.6 a2.4 2.4 0 1 0 0.1 0',
    bank: 'M3.5 9.5 L12 4 L20.5 9.5 Z M6.5 10 V17 M12 10 V17 M17.5 10 V17 M3.5 20 H20.5',
    help: 'M8.5 9 a3.5 3.5 0 1 1 5 3.2 C12.3 12.9 12 13.5 12 15 M12 19.2 V19.3',
    honest:
      'M12 20 C4 14.5 3 10.5 4.5 7.7 C6.2 4.8 10.3 5 12 8.2 C13.7 5 17.8 4.8 19.5 7.7 C21 10.5 20 14.5 12 20 Z',
    keep: 'M7 4 H17 V20 L12 16 L7 20 Z',
    lock: 'M5.5 11 H18.5 V20 H5.5 Z M8.5 11 V8 a3.5 3.5 0 0 1 7 0 V11',
    music: 'M9 18 V5.5 L19 3.5 V16 M9 18 a2.7 2.7 0 1 1 -0.1 -1 M19 16 a2.7 2.7 0 1 1 -0.1 -1',
    next: 'M5 12 H19 M13 6 L19 12 L13 18',
    pause: 'M8 5 V19 M16 5 V19',
    phone: 'M7.5 3 H16.5 V21 H7.5 Z M11.5 17.5 H12.5',
    play: 'M7 4.5 L19 12 L7 19.5 Z',
    power: 'M12 3.5 V12 M7 6.8 a7.5 7.5 0 1 0 10 0',
    send: 'M4 5 L20.5 12 L4 19 L7 12 Z M7 12 H13',
    share: 'M12 15 V4 M7.5 8 L12 3.5 L16.5 8 M5 12.5 V20 H19 V12.5',
    stack: 'M12 4 L20.5 8.5 L12 13 L3.5 8.5 Z M3.5 13 L12 17.5 L20.5 13',
    swap: 'M4 8.5 H19 M15 4.5 L19 8.5 L15 12.5 M20 16 H5 M9 12 L5 16 L9 20',
    wifi: 'M3 9.5 C8 4.8 16 4.8 21 9.5 M6.5 13.5 C9.5 10.8 14.5 10.8 17.5 13.5 M12 18 V18.1',
  };
  export type IconName = keyof typeof paths;
</script>

<script lang="ts">
  let { name, size = 22 }: { name: IconName; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
  <path
    d={paths[name]}
    fill="none"
    stroke="currentColor"
    stroke-width="2.6"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
</svg>

<style>
  svg {
    flex: none;
  }
</style>
