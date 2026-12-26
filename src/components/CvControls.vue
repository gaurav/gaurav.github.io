<script setup lang="ts">
// Controls for the CV: how much detail to show, and an optional topic to
// filter by. The CV itself is plain HTML that works without this component;
// it marks each item with data-priority and data-topics, and this component
// only sets attributes that the page's CSS and the `hidden` attribute act on.
// The choice is kept in the URL (?detail=2&topic=scala) so it can be linked to.
import { onMounted, ref, watch } from 'vue';

const props = defineProps<{
  topics: { slug: string; name: string }[];
}>();

const LEVELS = [
  { value: 1, label: 'Short' },
  { value: 2, label: 'Standard' },
  { value: 3, label: 'Full' },
];

const detail = ref(1);
const topic = ref('');

function apply() {
  const cv = document.querySelector<HTMLElement>('[data-cv-detail]');
  if (!cv) return;
  cv.dataset.cvDetail = String(detail.value);
  for (const element of cv.querySelectorAll<HTMLElement>('[data-topics]')) {
    const tagged = (element.dataset.topics ?? '').split(' ');
    element.hidden = topic.value !== '' && !tagged.includes(topic.value);
  }

  const url = new URL(window.location.href);
  if (detail.value === 1) url.searchParams.delete('detail');
  else url.searchParams.set('detail', String(detail.value));
  if (topic.value) url.searchParams.set('topic', topic.value);
  else url.searchParams.delete('topic');
  window.history.replaceState(null, '', url);
}

onMounted(() => {
  const params = new URLSearchParams(window.location.search);
  const requested = Number(params.get('detail'));
  if (LEVELS.some((level) => level.value === requested)) detail.value = requested;
  const requestedTopic = params.get('topic') ?? '';
  if (props.topics.some((t) => t.slug === requestedTopic)) topic.value = requestedTopic;
  apply();
  watch([detail, topic], apply);
});
</script>

<template>
  <form class="cv-controls" @submit.prevent>
    <fieldset>
      <legend>Detail</legend>
      <label v-for="level in LEVELS" :key="level.value">
        <input v-model="detail" type="radio" name="detail" :value="level.value" />
        {{ level.label }}
      </label>
    </fieldset>
    <label>
      Only show work involving
      <select v-model="topic" name="topic">
        <option value="">any topic</option>
        <option v-for="t in topics" :key="t.slug" :value="t.slug">{{ t.name }}</option>
      </select>
    </label>
  </form>
</template>
