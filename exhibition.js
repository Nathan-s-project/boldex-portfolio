(() => {
  const stage = document.querySelector('.exhibition-stage');
  const projects = [...document.querySelectorAll('.work-card')].map(card => ({
    title: card.querySelector('h3').textContent.trim(),
    category: card.querySelector('.work-caption p').textContent.trim(),
    image: card.querySelector('img').getAttribute('src'),
    alt: card.querySelector('img').alt
  }));

  const dialog = document.createElement('dialog');
  dialog.className = 'project-dialog';
  dialog.innerHTML = `<div class="project-dialog-inner">
    <button class="project-close" type="button" aria-label="Close project">×</button>
    <div class="project-art"><img alt=""></div>
    <div class="project-info">
      <p class="project-index"></p><h2 id="project-title"></h2><p class="project-category"></p>
      <button class="project-enlarge" type="button">Enlarge artwork ↗</button>
      <div class="project-controls"><button type="button" data-step="-1">← Previous</button><button type="button" data-step="1">Next →</button></div>
    </div></div>`;
  dialog.setAttribute('aria-labelledby', 'project-title');
  document.body.append(dialog);
  let current = 0;
  let opener;
  function showProject(index) {
    current = (index + projects.length) % projects.length;
    const project = projects[current];
    const image = dialog.querySelector('img');
    image.src = project.image;
    image.alt = project.alt;
    dialog.querySelector('.project-index').textContent = `Selected work / ${String(current + 1).padStart(2,'0')} of ${projects.length}`;
    dialog.querySelector('h2').textContent = project.title;
    dialog.querySelector('.project-category').textContent = project.category;
  }
  function openProject(index, element) {
    opener = element;
    showProject(index);
    dialog.showModal();
    document.body.classList.add('dialog-open');
  }
  document.querySelectorAll('[data-project]').forEach(button => {
    button.addEventListener('click', () => openProject(Number(button.dataset.project), button));
  });
  dialog.querySelector('.project-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
    const step = event.target.closest('[data-step]');
    if (step) showProject(current + Number(step.dataset.step));
  });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
    if (opener) opener.focus({preventScroll:true});
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showProject(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });

  const viewer = document.createElement('dialog');
  viewer.className = 'art-viewer';
  viewer.setAttribute('aria-label', 'Enlarged artwork');
  viewer.innerHTML = `<div class="art-viewer-bar"><span></span>
    <button type="button" class="art-zoom">Zoom in</button>
    <button type="button" class="art-viewer-close">Close ×</button></div>
    <div class="art-viewer-scroll"><img alt=""></div>`;
  document.body.append(viewer);
  const viewerImage = viewer.querySelector('img');
  const zoom = viewer.querySelector('.art-zoom');
  dialog.querySelector('.project-enlarge').addEventListener('click', () => {
    const project = projects[current];
    viewerImage.src = project.image.replace(/^media\//, '').replace(/\.webp$/, '.png');
    viewerImage.alt = project.alt;
    viewer.querySelector('.art-viewer-bar span').textContent = project.title;
    viewer.classList.remove('is-zoomed');
    zoom.textContent = 'Zoom in';
    viewer.showModal();
  });
  zoom.addEventListener('click', () => {
    const enlarged = viewer.classList.toggle('is-zoomed');
    zoom.textContent = enlarged ? 'Fit to screen' : 'Zoom in';
  });
  viewer.querySelector('.art-viewer-close').addEventListener('click', () => viewer.close());

})();
