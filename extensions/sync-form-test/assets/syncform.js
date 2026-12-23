(() => {
  if (window.SyncFormInitialized) return;
  window.SyncFormInitialized = true;

  // Same limit as PreviewField.jsx: label.slice(0, 15). Raise it in BOTH places.
  const LABEL_LIMIT = 15;
  const formUrl = (id) => `/apps/syncform/forms/${encodeURIComponent(id)}`;
  // Your app proxy must implement this POST route.
  const submitUrl = (id) => `${formUrl(id)}/submit`;

  // syncform.css must sit next to this file, with the same name.
  const cssUrl = document.currentScript?.src.replace(/\.js(\?|$)/, ".css$1");

  // Start loading the CSS now, so the form never shows unstyled.
  const cssReady = new Promise((done) => {
    if (!cssUrl) return done();
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = cssUrl;
    link.onload = link.onerror = () => done();
    document.head.appendChild(link);
    setTimeout(done, 4000);
  });

  const processed = new WeakSet();
  const requests = new Map();
  let uid = 0;

  // Polaris icons (generated from @shopify/polaris-icons).
  const ICONS = {"EmailIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M5.75 4.5c-1.519 0-2.75 1.231-2.75 2.75v5.5c0 1.519 1.231 2.75 2.75 2.75h8.5c1.519 0 2.75-1.231 2.75-2.75v-5.5c0-1.519-1.231-2.75-2.75-2.75h-8.5Zm-1.25 2.75c0-.69.56-1.25 1.25-1.25h8.5c.69 0 1.25.56 1.25 1.25v5.5c0 .69-.56 1.25-1.25 1.25h-8.5c-.69 0-1.25-.56-1.25-1.25v-5.5Zm2.067.32c-.375-.175-.821-.013-.997.363-.175.375-.013.821.363.997l3.538 1.651c.335.156.723.156 1.058 0l3.538-1.651c.376-.176.538-.622.363-.997-.175-.376-.622-.538-.997-.363l-3.433 1.602-3.433-1.602Z\"/></svg>","ViewIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M13 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm-1.5 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z\"/><path fill-rule=\"evenodd\" d=\"M10 4c-2.476 0-4.348 1.23-5.577 2.532a9.266 9.266 0 0 0-1.4 1.922 5.98 5.98 0 0 0-.37.818c-.082.227-.153.488-.153.728s.071.501.152.728c.088.246.213.524.371.818.317.587.784 1.27 1.4 1.922 1.229 1.302 3.1 2.532 5.577 2.532 2.476 0 4.348-1.23 5.577-2.532a9.265 9.265 0 0 0 1.4-1.922 5.98 5.98 0 0 0 .37-.818c.082-.227.153-.488.153-.728s-.071-.501-.152-.728a5.984 5.984 0 0 0-.371-.818 9.269 9.269 0 0 0-1.4-1.922c-1.229-1.302-3.1-2.532-5.577-2.532Zm-5.999 6.002v-.004c.004-.02.017-.09.064-.223a4.5 4.5 0 0 1 .278-.608 7.768 7.768 0 0 1 1.17-1.605c1.042-1.104 2.545-2.062 4.487-2.062 1.942 0 3.445.958 4.486 2.062a7.77 7.77 0 0 1 1.17 1.605c.13.24.221.447.279.608.047.132.06.203.064.223v.004c-.004.02-.017.09-.064.223a4.503 4.503 0 0 1-.278.608 7.768 7.768 0 0 1-1.17 1.605c-1.042 1.104-2.545 2.062-4.487 2.062-1.942 0-3.445-.958-4.486-2.062a7.766 7.766 0 0 1-1.17-1.605 4.5 4.5 0 0 1-.279-.608c-.047-.132-.06-.203-.064-.223Z\"/></svg>","HideIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M11.977 4.751a7.598 7.598 0 0 0-1.977-.251c-2.444 0-4.196 1.045-5.325 2.233a7.188 7.188 0 0 0-1.243 1.773c-.26.532-.432 1.076-.432 1.494 0 .418.171.962.432 1.493.172.354.4.734.687 1.116l1.074-1.074a5.388 5.388 0 0 1-.414-.7c-.221-.453-.279-.753-.279-.835 0-.082.058-.382.279-.835a5.71 5.71 0 0 1 .983-1.398c.89-.937 2.264-1.767 4.238-1.767.24 0 .471.012.693.036l1.284-1.285Z\"/><path fill-rule=\"evenodd\" d=\"M4.25 14.6a.75.75 0 0 0 1.067 1.053l1.062-1.061c.975.543 2.177.908 3.621.908 2.45 0 4.142-1.05 5.24-2.242 1.078-1.17 1.588-2.476 1.738-3.076a.749.749 0 0 0 0-.364c-.15-.6-.66-1.906-1.738-3.076a7.245 7.245 0 0 0-.51-.502l.923-.923a.75.75 0 0 0-1.053-1.068l-.008.008-10.335 10.336-.008.007Zm5.75-.6c-.978 0-1.809-.204-2.506-.523l1.108-1.109a2.75 2.75 0 0 0 3.766-3.766l1.3-1.299c.169.147.325.3.469.455a6.387 6.387 0 0 1 1.332 2.242 6.387 6.387 0 0 1-1.332 2.242c-.86.933-2.17 1.758-4.137 1.758Zm0-2.75c-.087 0-.172-.01-.254-.026l1.478-1.478a1.25 1.25 0 0 1-1.224 1.504Z\"/></svg>","DeleteIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M11.5 8.25a.75.75 0 0 1 .75.75v4.25a.75.75 0 0 1-1.5 0v-4.25a.75.75 0 0 1 .75-.75Z\"/><path d=\"M9.25 9a.75.75 0 0 0-1.5 0v4.25a.75.75 0 0 0 1.5 0v-4.25Z\"/><path fill-rule=\"evenodd\" d=\"M7.25 5.25a2.75 2.75 0 0 1 5.5 0h3a.75.75 0 0 1 0 1.5h-.75v5.45c0 1.68 0 2.52-.327 3.162a3 3 0 0 1-1.311 1.311c-.642.327-1.482.327-3.162.327h-.4c-1.68 0-2.52 0-3.162-.327a3 3 0 0 1-1.311-1.311c-.327-.642-.327-1.482-.327-3.162v-5.45h-.75a.75.75 0 0 1 0-1.5h3Zm1.5 0a1.25 1.25 0 1 1 2.5 0h-2.5Zm-2.25 1.5h7v5.45c0 .865-.001 1.423-.036 1.848-.033.408-.09.559-.128.633a1.5 1.5 0 0 1-.655.655c-.074.038-.225.095-.633.128-.425.035-.983.036-1.848.036h-.4c-.865 0-1.423-.001-1.848-.036-.408-.033-.559-.09-.633-.128a1.5 1.5 0 0 1-.656-.655c-.037-.074-.094-.225-.127-.633-.035-.425-.036-.983-.036-1.848v-5.45Z\"/></svg>","PersonIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M10 3a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm-2 3.5a2 2 0 1 1 4 0 2 2 0 0 1-4 0Z\"/><path fill-rule=\"evenodd\" d=\"M15.484 14.227a6.274 6.274 0 0 0-10.968 0l-.437.786a1.338 1.338 0 0 0 1.17 1.987h9.502a1.338 1.338 0 0 0 1.17-1.987l-.437-.786Zm-9.657.728a4.773 4.773 0 0 1 8.346 0l.302.545h-8.95l.302-.545Z\"/></svg>","PhoneIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M6.75 4.5c-1.283 0-2.213 1.025-2.044 2.127.384 2.498 1.296 4.459 2.707 5.89 1.41 1.43 3.373 2.389 5.96 2.786 1.101.17 2.126-.76 2.126-2.044v-.727a.25.25 0 0 0-.187-.242l-1.9-.498a.25.25 0 0 0-.182.022l-1.067.576c-.69.373-1.638.492-2.422-.056a8.678 8.678 0 0 1-2.071-2.09c-.542-.787-.423-1.735-.045-2.428l.57-1.047a.252.252 0 0 0 .022-.182l-.498-1.9a.25.25 0 0 0-.242-.187h-.726Zm-3.526 2.355c-.334-2.174 1.497-3.856 3.527-3.855h.726a1.75 1.75 0 0 1 1.693 1.306l.498 1.9c.113.43.058.885-.153 1.276l-.001.002-.572 1.05c-.191.351-.169.668-.036.86a7.184 7.184 0 0 0 1.694 1.71c.187.13.498.156.85-.034l1.067-.576a1.75 1.75 0 0 1 1.276-.153l1.9.498a1.75 1.75 0 0 1 1.306 1.693v.727c0 2.03-1.68 3.86-3.854 3.527-2.838-.436-5.12-1.511-6.8-3.216-1.68-1.703-2.701-3.978-3.121-6.715Z\"/></svg>","LockIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M10.75 13.05a1.5 1.5 0 1 0-1.5 0v.45a.75.75 0 0 0 1.5 0v-.45Z\"/><path fill-rule=\"evenodd\" d=\"M6.25 7.095v-.345a3.75 3.75 0 1 1 7.5 0v.345a3.001 3.001 0 0 1 2.25 2.905v4a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3v-4a3 3 0 0 1 2.25-2.905Zm1.5-.345a2.25 2.25 0 0 1 4.5 0v.25h-4.5v-.25Zm-2.25 3.25a1.5 1.5 0 0 1 1.5-1.5h6a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-6a1.5 1.5 0 0 1-1.5-1.5v-4Z\"/></svg>","CalendarIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M7.75 3.5a.75.75 0 0 0-1.5 0v.407a3.075 3.075 0 0 0-.702.252 3.75 3.75 0 0 0-1.64 1.639c-.226.444-.32.924-.365 1.47-.043.531-.043 1.187-.043 2v1.464c0 .813 0 1.469.043 2 .045.546.14 1.026.366 1.47a3.75 3.75 0 0 0 1.639 1.64c.444.226.924.32 1.47.365.531.043 1.187.043 2 .043h3.383c.323 0 .542 0 .735-.02a3.75 3.75 0 0 0 3.344-3.344c.02-.193.02-.412.02-.735v-2.883c0-.813 0-1.469-.043-2-.045-.546-.14-1.026-.366-1.47a3.75 3.75 0 0 0-1.639-1.64 3.076 3.076 0 0 0-.702-.251v-.407a.75.75 0 0 0-1.5 0v.259c-.373-.009-.794-.009-1.268-.009h-1.964c-.474 0-.895 0-1.268.009v-.259Zm-1.521 1.995c.197-.1.458-.17.912-.207.462-.037 1.057-.038 1.909-.038h1.9c.853 0 1.447 0 1.91.038.453.037.714.107.912.207.423.216.767.56.983.984.1.197.17.458.207.912.014.18.024.38.029.609h-9.982c.006-.228.015-.429.03-.61.036-.453.106-.714.206-.911a2.25 2.25 0 0 1 .984-.984Zm-1.229 4.005v1.2c0 .853 0 1.447.038 1.91.037.453.107.714.207.912.216.423.56.767.984.983.197.1.458.17.912.207.462.037 1.057.038 1.909.038h3.306c.385 0 .52-.001.626-.012a2.25 2.25 0 0 0 2.006-2.006c.011-.106.012-.241.012-.626v-2.606h-10Z\"/></svg>","ClockIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M10.75 6a.75.75 0 0 0-1.5 0v4c0 .199.079.39.22.53l2 2a.75.75 0 1 0 1.06-1.06l-1.78-1.78v-3.69Z\"/><path fill-rule=\"evenodd\" d=\"M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-1.5 0a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0Z\"/></svg>","LocationIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M10 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm0-1.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z\"/><path fill-rule=\"evenodd\" d=\"M8.827 16h-3.077a.75.75 0 0 0 0 1.5h8.5a.75.75 0 0 0 0-1.5h-3.077l.07-.061a17.427 17.427 0 0 0 1.707-1.758c1.224-1.46 2.55-3.574 2.55-5.954 0-3.167-2.328-5.477-5.5-5.477s-5.5 2.31-5.5 5.477c0 2.38 1.326 4.495 2.55 5.954a17.426 17.426 0 0 0 1.777 1.819Zm1.173-11.75c-2.35 0-4 1.646-4 3.977 0 1.846 1.049 3.618 2.2 4.99a15.919 15.919 0 0 0 1.8 1.816 15.92 15.92 0 0 0 1.8-1.817c1.151-1.371 2.2-3.143 2.2-4.99 0-2.33-1.65-3.976-4-3.976Z\"/></svg>","GlobeIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M3 10a7 7 0 1 1 14 0 7 7 0 0 1-14 0Zm7-5.5a5.497 5.497 0 0 0-4.737 2.703l2 1.999c.472.472.737 1.113.737 1.78v.518a.5.5 0 0 0 .5.5 2 2 0 0 1 2 2v1.478a5.504 5.504 0 0 0 4.52-3.228h-1.02a.75.75 0 0 1-.75-.75v-.5a.75.75 0 0 0-.75-.75h-2.5a1.755 1.755 0 0 1-1.07-3.144l.463-.356a.393.393 0 0 0 .152-.312v-.04c0-.885.62-1.624 1.449-1.808a5.531 5.531 0 0 0-.994-.09Zm2.875.81a1.85 1.85 0 0 1-1.477.735.352.352 0 0 0-.353.353v.04c0 .587-.271 1.14-.736 1.499l-.462.356a.256.256 0 0 0 .153.457h2.5a2.25 2.25 0 0 1 2.236 2h.713a5.497 5.497 0 0 0-2.574-5.44Zm-8.375 4.69c0-.443.052-.875.152-1.288l1.55 1.55c.19.191.298.45.298.72v.518a2 2 0 0 0 2 2 .5.5 0 0 1 .5.5v1.41a5.502 5.502 0 0 1-4.5-5.41Z\"/></svg>","LinkIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M15.842 4.175a3.746 3.746 0 0 0-5.298 0l-2.116 2.117a3.75 3.75 0 0 0 .01 5.313l.338.336a.75.75 0 1 0 1.057-1.064l-.339-.337a2.25 2.25 0 0 1-.005-3.187l2.116-2.117a2.246 2.246 0 1 1 3.173 3.18l-1.052 1.047a.75.75 0 0 0 1.058 1.064l1.052-1.047a3.746 3.746 0 0 0 .006-5.305Zm-11.664 11.67a3.75 3.75 0 0 0 5.304 0l2.121-2.121a3.75 3.75 0 0 0 0-5.303l-.362-.362a.75.75 0 0 0-1.06 1.06l.362.362a2.25 2.25 0 0 1 0 3.182l-2.122 2.122a2.25 2.25 0 1 1-3.182-3.182l1.07-1.07a.75.75 0 1 0-1.062-1.06l-1.069 1.069a3.75 3.75 0 0 0 0 5.303Z\"/></svg>","SearchIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M12.323 13.383a5.5 5.5 0 1 1 1.06-1.06l2.897 2.897a.75.75 0 1 1-1.06 1.06l-2.897-2.897Zm.677-4.383a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z\"/></svg>","ChatIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M7 15v-2.291a3 3 0 0 1-2.5-2.959v-1.25a3 3 0 0 1 3-3h5a3 3 0 0 1 3 3v1.25a3 3 0 0 1-3 3h-2.461l-3.039 2.25Zm3.534-.75h1.966a4.5 4.5 0 0 0 4.5-4.5v-1.25a4.5 4.5 0 0 0-4.5-4.5h-5a4.5 4.5 0 0 0-4.5 4.5v1.25a4.498 4.498 0 0 0 2.5 4.032v1.218a1.5 1.5 0 0 0 2.393 1.206l2.64-1.956Zm-4.534-6.5a.75.75 0 0 1 .75-.75h5.5a.75.75 0 0 1 0 1.5h-5.5a.75.75 0 0 1-.75-.75Zm.75 2a.75.75 0 0 0 0 1.5h3.5a.75.75 0 0 0 0-1.5h-3.5Z\"/></svg>","EditIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M15.655 4.344a2.695 2.695 0 0 0-3.81 0l-.599.599-.009-.009-1.06 1.06.008.01-5.88 5.88a2.75 2.75 0 0 0-.805 1.944v1.922a.75.75 0 0 0 .75.75h1.922a2.75 2.75 0 0 0 1.944-.806l7.54-7.539a2.695 2.695 0 0 0 0-3.81Zm-4.409 2.72-5.88 5.88a1.25 1.25 0 0 0-.366.884v1.172h1.172c.331 0 .65-.132.883-.366l5.88-5.88-1.689-1.69Zm2.75.629.599-.599a1.195 1.195 0 1 0-1.69-1.689l-.598.599 1.69 1.689Z\"/></svg>","HomeIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M8.344 3.692a2.25 2.25 0 0 1 3.312 0l3.854 4.19a3.75 3.75 0 0 1 .99 2.538v3.33a2.75 2.75 0 0 1-2.75 2.75h-1.75a1.5 1.5 0 0 1-1.5-1.5v-2h-1v2a1.5 1.5 0 0 1-1.5 1.5h-1.75a2.75 2.75 0 0 1-2.75-2.75v-3.33c0-.94.353-1.847.99-2.539l3.854-4.189Zm2.208 1.016a.75.75 0 0 0-1.104 0l-3.854 4.189a2.25 2.25 0 0 0-.594 1.523v3.33c0 .69.56 1.25 1.25 1.25h1.75v-2a1.5 1.5 0 0 1 1.5-1.5h1a1.5 1.5 0 0 1 1.5 1.5v2h1.75c.69 0 1.25-.56 1.25-1.25v-3.33a2.25 2.25 0 0 0-.594-1.523l-3.854-4.19Z\"/></svg>","StarIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M8.872 4.123c.453-.95 1.803-.95 2.256 0l1.39 2.912 3.199.421c1.042.138 1.46 1.422.697 2.146l-2.34 2.222.587 3.172c.192 1.034-.901 1.828-1.825 1.327l-2.836-1.54-2.836 1.54c-.924.501-2.017-.293-1.825-1.327l.587-3.172-2.34-2.222c-.762-.724-.345-2.008.697-2.146l3.2-.421 1.389-2.912Zm1.128 1.119-1.222 2.561a1.25 1.25 0 0 1-.965.701l-2.814.371 2.058 1.954c.307.292.446.718.369 1.134l-.517 2.791 2.495-1.354a1.25 1.25 0 0 1 1.192 0l2.495 1.354-.517-2.79a1.25 1.25 0 0 1 .369-1.135l2.058-1.954-2.814-.37a1.25 1.25 0 0 1-.965-.702l-1.222-2.561Z\"/></svg>","StarFilledIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M11.128 4.123c-.453-.95-1.803-.95-2.256 0l-1.39 2.912-3.199.421c-1.042.138-1.46 1.422-.697 2.146l2.34 2.222-.587 3.172c-.192 1.034.901 1.828 1.825 1.327l2.836-1.54 2.836 1.54c.924.501 2.017-.293 1.825-1.327l-.587-3.172 2.34-2.222c.762-.724.345-2.008-.697-2.146l-3.2-.421-1.389-2.912Z\"/></svg>","HeartIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M8.469 5.785c-.966-1.047-2.505-1.047-3.47 0-.998 1.081-.998 2.857 0 3.939l5.001 5.42 5.002-5.42c.997-1.082.997-2.858 0-3.939-.966-1.047-2.505-1.047-3.47 0l-.98 1.062a.75.75 0 0 1-1.103 0l-.98-1.062Zm-4.573-1.017c1.56-1.69 4.115-1.69 5.675 0l.429.464.429-.464c1.56-1.69 4.115-1.69 5.675 0 1.528 1.656 1.528 4.317 0 5.973l-5.185 5.62a1.25 1.25 0 0 1-1.838 0l-5.185-5.62c-1.528-1.656-1.528-4.317 0-5.973Z\"/></svg>","CartIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M2.5 3.75a.75.75 0 0 1 .75-.75h1.612a1.75 1.75 0 0 1 1.732 1.5h9.656a.75.75 0 0 1 .748.808l-.358 4.653a2.75 2.75 0 0 1-2.742 2.539h-6.351l.093.78a.25.25 0 0 0 .248.22h6.362a.75.75 0 0 1 0 1.5h-6.362a1.75 1.75 0 0 1-1.738-1.543l-1.04-8.737a.25.25 0 0 0-.248-.22h-1.612a.75.75 0 0 1-.75-.75Zm4.868 7.25h6.53a1.25 1.25 0 0 0 1.246-1.154l.296-3.846h-8.667l.595 5Z\"/><path d=\"M10 17a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z\"/><path d=\"M15 17a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z\"/></svg>","StoreIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M13.257 3h-6.514a1.25 1.25 0 0 0-.983.478l-2.386 3.037a1.75 1.75 0 0 0-.374 1.08v.655a2.75 2.75 0 0 0 1.5 2.45v4.55c0 .966.784 1.75 1.75 1.75h7.5a1.75 1.75 0 0 0 1.75-1.75v-4.55a2.75 2.75 0 0 0 1.5-2.45v-.481c0-.504-.17-.994-.48-1.39l-2.28-2.901a1.25 1.25 0 0 0-.983-.478Zm-.257 12.5h.75a.25.25 0 0 0 .25-.25v-4.25a2.742 2.742 0 0 1-2-.863 2.742 2.742 0 0 1-2 .863 2.742 2.742 0 0 1-2-.863 2.742 2.742 0 0 1-2 .863v4.25c0 .138.112.25.25.25h3.75v-2.5a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v2.5Zm-7-6h-.25c-.69 0-1.25-.56-1.25-1.25v-.654a.25.25 0 0 1 .053-.155l2.312-2.941h6.27l2.205 2.805a.75.75 0 0 1 .16.464v.481c0 .69-.56 1.25-1.25 1.25h-.25c-.69 0-1.25-.56-1.25-1.25v-.5a.75.75 0 0 0-1.5 0v.5a1.25 1.25 0 1 1-2.5 0v-.5a.75.75 0 0 0-1.5 0v.5c0 .69-.56 1.25-1.25 1.25Z\"/></svg>","GiftCardIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M8.798 7.992c-.343-.756-1.098-1.242-1.928-1.242-1.173 0-2.119.954-2.119 2.122 0 1.171.95 2.128 2.125 2.128h.858c-.595.51-1.256.924-1.84 1.008-.41.058-.694.438-.635.848.058.41.438.695.848.636 1.11-.158 2.128-.919 2.803-1.53.121-.11.235-.217.341-.322.106.105.22.213.34.322.676.611 1.693 1.372 2.804 1.53.41.059.79-.226.848-.636.059-.41-.226-.79-.636-.848-.583-.084-1.244-.498-1.839-1.008h.858c1.176 0 2.125-.957 2.125-2.128 0-1.168-.946-2.122-2.119-2.122-.83 0-1.585.486-1.928 1.242l-.453.996-.453-.996Zm-.962 1.508h-.96c-.343 0-.625-.28-.625-.628 0-.344.28-.622.619-.622.242 0 .462.142.563.363l.403.887Zm3.79 0h-.96l.403-.887c.1-.221.32-.363.563-.363.34 0 .619.278.619.622 0 .347-.282.628-.625.628Z\"/><path fill-rule=\"evenodd\" d=\"M2.499 6.75c0-1.519 1.231-2.75 2.75-2.75h9.5c1.519 0 2.75 1.231 2.75 2.75v2.945l.002.055c0 .018 0 .037-.002.055v3.445c0 1.519-1.231 2.75-2.75 2.75h-9.5c-1.519 0-2.75-1.231-2.75-2.75v-6.5Zm13.5 2.25h-1.248c-.414 0-.75.336-.75.75s.336.75.75.75h1.248v2.75c0 .69-.56 1.25-1.25 1.25h-4.748v-1c0-.414-.336-.75-.75-.75s-.75.336-.75.75v1h-3.252c-.69 0-1.25-.56-1.25-1.25v-2.792c.292-.102.502-.38.502-.708 0-.327-.21-.606-.502-.708v-2.292c0-.69.56-1.25 1.25-1.25h3.252v.75c0 .414.336.75.75.75s.75-.336.75-.75v-.75h4.748c.69 0 1.25.56 1.25 1.25v2.25Z\"/></svg>","InfoIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M10 14a.75.75 0 0 1-.75-.75v-3.5a.75.75 0 0 1 1.5 0v3.5a.75.75 0 0 1-.75.75Z\"/><path d=\"M9 7a1 1 0 1 1 2 0 1 1 0 0 1-2 0Z\"/><path fill-rule=\"evenodd\" d=\"M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-1.5 0a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0Z\"/></svg>","QuestionCircleIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M10 7.25c-.69 0-1.25.56-1.25 1.25a.75.75 0 0 1-1.5 0 2.75 2.75 0 1 1 3.758 2.56.61.61 0 0 0-.226.147.154.154 0 0 0-.032.046.75.75 0 0 1-1.5-.003c0-.865.696-1.385 1.208-1.586a1.25 1.25 0 0 0-.458-2.414Z\"/><path d=\"M10 14.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z\"/><path fill-rule=\"evenodd\" d=\"M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm0-1.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11Z\"/></svg>","SendIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"m5.008 9.61-2.01-4.75c-.354-.838.506-1.676 1.336-1.3l12.163 5.53a1 1 0 0 1 0 1.82l-12.163 5.53c-.83.376-1.69-.462-1.335-1.3l2.01-4.75a1 1 0 0 0 0-.78Zm1.382-.584-1.51-3.57 9.995 4.544-9.995 4.543 1.51-3.569c.03-.074.058-.148.082-.224h3.778a.75.75 0 0 0 0-1.5h-3.778a2.5 2.5 0 0 0-.082-.224Z\"/></svg>","NoteIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M6.55 7.25a.7.7 0 0 1 .7-.7h5.5a.7.7 0 0 1 0 1.4h-5.5a.7.7 0 0 1-.7-.7Z\"/><path d=\"M7 9.05a.7.7 0 0 0 0 1.4h2.25a.7.7 0 1 0 0-1.4h-2.25Z\"/><path fill-rule=\"evenodd\" d=\"M3.5 6.25a2.75 2.75 0 0 1 2.75-2.75h7.5a2.75 2.75 0 0 1 2.75 2.75v5.5a.75.75 0 0 1-.22.53l-4 4a.75.75 0 0 1-.53.22h-5.5a2.75 2.75 0 0 1-2.75-2.75v-7.5Zm2.75-1.25c-.69 0-1.25.56-1.25 1.25v7.5c0 .69.56 1.25 1.25 1.25h4.75v-2.25c0-.966.784-1.75 1.75-1.75h2.25v-4.75c0-.69-.56-1.25-1.25-1.25h-7.5Zm7.69 7.5h-1.19a.25.25 0 0 0-.25.25v1.19l1.44-1.44Z\"/></svg>","FileIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M8 12.5a1 1 0 1 0 0 2h4a1 1 0 1 0 0-2h-4Z\"/><path fill-rule=\"evenodd\" d=\"M6.75 2.5a2.75 2.75 0 0 0-2.75 2.75v9.5a2.75 2.75 0 0 0 2.75 2.75h6.5a2.75 2.75 0 0 0 2.75-2.75v-6a.75.75 0 0 0-.22-.53l-5.5-5.5a.75.75 0 0 0-.53-.22h-3Zm-1.25 2.75c0-.69.56-1.25 1.25-1.25h2.25v3.75c0 .966.784 1.75 1.75 1.75h3.75v5.25c0 .69-.56 1.25-1.25 1.25h-6.5c-.69 0-1.25-.56-1.25-1.25v-9.5Zm7.94 2.75-2.94-2.94v2.69c0 .138.112.25.25.25h2.69Z\"/></svg>","ImageIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M12.5 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z\"/><path fill-rule=\"evenodd\" d=\"M9.018 3.5h1.964c.813 0 1.469 0 2 .043.546.045 1.026.14 1.47.366a3.75 3.75 0 0 1 1.64 1.639c.226.444.32.924.365 1.47.043.531.043 1.187.043 2v1.964c0 .813 0 1.469-.043 2-.045.546-.14 1.026-.366 1.47a3.75 3.75 0 0 1-1.639 1.64c-.444.226-.924.32-1.47.365-.531.043-1.187.043-2 .043h-1.964c-.813 0-1.469 0-2-.043-.546-.045-1.026-.14-1.47-.366a3.75 3.75 0 0 1-1.64-1.639c-.226-.444-.32-.924-.365-1.47-.043-.531-.043-1.187-.043-2v-1.964c0-.813 0-1.469.043-2 .045-.546.14-1.026.366-1.47a3.75 3.75 0 0 1 1.639-1.64c.444-.226.924-.32 1.47-.365.531-.043 1.187-.043 2-.043Zm-1.877 1.538c-.454.037-.715.107-.912.207a2.25 2.25 0 0 0-.984.984c-.1.197-.17.458-.207.912-.037.462-.038 1.057-.038 1.909v1.428l.723-.867a1.75 1.75 0 0 1 2.582-.117l2.695 2.695 1.18-1.18a1.75 1.75 0 0 1 2.604.145l.216.27v-2.374c0-.852 0-1.447-.038-1.91-.037-.453-.107-.714-.207-.911a2.25 2.25 0 0 0-.984-.984c-.197-.1-.458-.17-.912-.207-.462-.037-1.056-.038-1.909-.038h-1.9c-.852 0-1.447 0-1.91.038Zm-2.103 7.821a7.12 7.12 0 0 1-.006-.08.746.746 0 0 0 .044-.049l1.8-2.159a.25.25 0 0 1 .368-.016l3.226 3.225a.75.75 0 0 0 1.06 0l1.71-1.71a.25.25 0 0 1 .372.021l1.213 1.516c-.021.06-.045.114-.07.165-.216.423-.56.767-.984.983-.197.1-.458.17-.912.207-.462.037-1.056.038-1.909.038h-1.9c-.852 0-1.447 0-1.91-.038-.453-.037-.714-.107-.911-.207a2.25 2.25 0 0 1-.984-.984c-.1-.197-.17-.458-.207-.912Z\"/></svg>","HashtagIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M14.239 4.379a.75.75 0 1 0-1.478-.257l-.457 2.628h-3.478l.413-2.371a.75.75 0 0 0-1.478-.257l-.457 2.628h-2.804a.75.75 0 0 0 0 1.5h2.543l-.609 3.5h-2.434a.75.75 0 0 0 0 1.5h2.174l-.413 2.372a.75.75 0 1 0 1.478.257l.457-2.629h3.478l-.413 2.372a.75.75 0 1 0 1.478.257l.457-2.629h2.804a.75.75 0 0 0 0-1.5h-2.543l.609-3.5h2.434a.75.75 0 0 0 0-1.5h-2.174l.413-2.371Zm-6.282 7.371h3.477l.61-3.5h-3.478l-.61 3.5Z\"/></svg>","CheckIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M15.78 5.97a.75.75 0 0 1 0 1.06l-6.5 6.5a.75.75 0 0 1-1.06 0l-3.25-3.25a.75.75 0 1 1 1.06-1.06l2.72 2.72 5.97-5.97a.75.75 0 0 1 1.06 0Z\"/></svg>","ThumbsUpIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M12.539 14.57a9.25 9.25 0 0 1-4.074-.838l-.307-.141a3.751 3.751 0 0 0-1.158-.32v-5.222a1.5 1.5 0 0 0 .15-.099 6.489 6.489 0 0 0 2.475-3.95 1.41 1.41 0 0 1 1.378 1.557l-.133 1.26a1.75 1.75 0 0 0 1.74 1.933h1.595c.758 0 1.342.67 1.239 1.42l-.338 2.449a2.25 2.25 0 0 1-2.176 1.942l-.391.01Zm-7.039-6.32h-1v5h1v-5Zm2.34 6.845a10.75 10.75 0 0 0 4.735.975l.391-.01a3.75 3.75 0 0 0 3.626-3.236l.337-2.448a2.75 2.75 0 0 0-2.724-3.126h-1.594a.25.25 0 0 1-.249-.276l.133-1.26a2.91 2.91 0 0 0-2.894-3.214h-.364c-.5 0-.928.357-1.017.849l-.055.303a4.989 4.989 0 0 1-1.915 3.098h-2c-.69 0-1.25.56-1.25 1.25v5.5c0 .69.56 1.25 1.25 1.25h2.345c.324 0 .644.07.938.205l.307.14Z\"/></svg>","ProductIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M13 8a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z\"/><path fill-rule=\"evenodd\" d=\"M11.276 3.5a3.75 3.75 0 0 0-2.701 1.149l-4.254 4.417a2.75 2.75 0 0 0 .036 3.852l2.898 2.898a2.5 2.5 0 0 0 3.502.033l4.747-4.571a3.25 3.25 0 0 0 .996-2.341v-2.187a3.25 3.25 0 0 0-3.25-3.25h-1.974Zm-1.62 2.19a2.25 2.25 0 0 1 1.62-.69h1.974c.966 0 1.75.784 1.75 1.75v2.187c0 .475-.194.93-.536 1.26l-4.747 4.572a1 1 0 0 1-1.401-.014l-2.898-2.898a1.25 1.25 0 0 1-.016-1.75l4.253-4.418Z\"/></svg>","OrderIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M6.976 3.5a2.75 2.75 0 0 0-2.72 2.347l-.662 4.46a8.75 8.75 0 0 0-.094 1.282v1.661a3.25 3.25 0 0 0 3.25 3.25h6.5a3.25 3.25 0 0 0 3.25-3.25v-1.66c0-.43-.032-.858-.095-1.283l-.66-4.46a2.75 2.75 0 0 0-2.72-2.347h-6.05Zm-1.237 2.567a1.25 1.25 0 0 1 1.237-1.067h6.048c.62 0 1.146.454 1.237 1.067l.583 3.933h-2.484a1.25 1.25 0 0 0-1.185.855l-.159.474a.25.25 0 0 1-.237.171h-1.558a.25.25 0 0 1-.237-.17l-.159-.475a1.25 1.25 0 0 0-1.185-.855h-2.484l.583-3.933Zm-.738 5.433-.001.09v1.66c0 .966.784 1.75 1.75 1.75h6.5a1.75 1.75 0 0 0 1.75-1.75v-1.75h-2.46l-.1.303a1.75 1.75 0 0 1-1.66 1.197h-1.56a1.75 1.75 0 0 1-1.66-1.197l-.1-.303h-2.46Z\"/></svg>","MoneyIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M12.379 4h-7.258c-.395 0-.736 0-1.017.023-.297.024-.592.078-.875.222-.424.216-.768.56-.984.984-.144.283-.198.578-.222.875-.023.28-.023.622-.023 1.017v3.008c0 .395 0 .736.023 1.017.024.297.078.592.222.875.216.424.56.768.984.984.283.144.578.198.875.222.121.01.254.016.397.019.001.243.006.46.022.65.024.297.078.592.222.875.216.424.56.768.984.984.283.144.578.198.875.222.28.023.622.023 1.017.023h7.258c.395 0 .736 0 1.017-.023.297-.024.592-.078.875-.222.424-.216.768-.56.984-.984.144-.283.198-.578.222-.875.023-.28.023-.622.023-1.017v-3.008c0-.395 0-.736-.023-1.017-.024-.297-.078-.592-.222-.875-.216-.424-.56-.768-.983-.984-.284-.144-.58-.198-.876-.222-.121-.01-.254-.016-.397-.019-.001-.243-.006-.46-.022-.65-.024-.297-.078-.592-.222-.875-.216-.424-.56-.768-.984-.984-.283-.144-.578-.198-.875-.222-.28-.023-.622-.023-1.017-.023Zm1.62 2.75h-6.378c-.395 0-.736 0-1.017.023-.297.024-.592.078-.875.222-.424.216-.768.56-.984.984-.144.283-.198.578-.222.875-.023.28-.023.622-.023 1.017v1.874c-.104-.002-.194-.006-.274-.013-.204-.017-.28-.045-.316-.064-.142-.072-.256-.186-.328-.327-.02-.038-.047-.113-.064-.317-.017-.212-.018-.492-.018-.924v-2.95c0-.432 0-.712.018-.924.017-.204.045-.28.064-.316.072-.142.186-.256.328-.328.037-.02.112-.047.316-.064.212-.017.492-.018.924-.018h7.2c.432 0 .712 0 .924.018.204.017.28.045.317.064.14.072.255.186.327.328.02.037.047.112.064.316.011.138.016.305.017.524Zm-6.349 7.75h1.178c-.515-.796-.828-1.848-.828-3 0-1.278.385-2.43 1.002-3.25h-1.352c-.432 0-.712 0-.924.018-.204.017-.28.045-.316.064-.142.072-.256.186-.328.328-.02.037-.047.112-.064.316-.017.212-.018.492-.018.924v2.95c0 .432 0 .712.018.924.017.204.045.28.064.317.072.14.186.255.328.327.037.02.112.047.316.064.212.017.492.018.924.018Zm6.85-3c0-1.278-.384-2.43-1.002-3.25h1.352c.432 0 .712 0 .924.018.204.017.28.045.316.064.142.072.256.186.328.328.02.037.047.112.064.316.017.212.018.492.018.924v2.95c0 .432 0 .712-.018.924-.017.204-.045.28-.064.317-.072.14-.186.255-.328.327-.037.02-.112.047-.316.064-.212.017-.492.018-.924.018h-1.178c.515-.796.828-1.848.828-3Zm-4.332 2.304c-.384-.532-.668-1.342-.668-2.304 0-.962.284-1.772.668-2.304.385-.533.787-.696 1.082-.696.295 0 .697.163 1.082.696.384.532.668 1.342.668 2.304 0 .962-.284 1.772-.668 2.304-.385.533-.787.696-1.082.696-.295 0-.697-.163-1.082-.696Z\"/></svg>","PhoneInIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" d=\"M6.751 3c-2.03 0-3.861 1.681-3.527 3.855.42 2.737 1.442 5.012 3.12 6.715 1.68 1.705 3.962 2.78 6.801 3.216 2.174.334 3.854-1.497 3.854-3.527v-.727a1.75 1.75 0 0 0-1.306-1.693l-1.9-.498a1.75 1.75 0 0 0-1.276.153l-1.067.576c-.352.19-.663.165-.85.034a7.184 7.184 0 0 1-1.694-1.71c-.133-.192-.155-.509.036-.86l.572-1.05.001-.002c.211-.39.266-.846.153-1.276l-.498-1.9a1.75 1.75 0 0 0-1.693-1.306h-.726Zm-2.045 3.627c-.169-1.102.76-2.127 2.045-2.127h.726a.25.25 0 0 1 .242.187l.498 1.9a.252.252 0 0 1-.022.182l-.57 1.047c-.378.693-.496 1.64.045 2.428a8.678 8.678 0 0 0 2.071 2.09c.784.548 1.731.429 2.422.056l1.067-.576a.25.25 0 0 1 .182-.022l1.9.498a.25.25 0 0 1 .187.242v.727c0 1.284-1.025 2.213-2.126 2.044-2.587-.397-4.55-1.356-5.96-2.786-1.41-1.431-2.323-3.392-2.707-5.89Z\"/><path d=\"M14.749 9.01a.75.75 0 0 0 0-1.5h-1.19l2.72-2.72a.75.75 0 0 0-1.06-1.06l-2.72 2.72v-1.19a.75.75 0 0 0-1.5 0v3c0 .414.336.75.75.75h3Z\"/></svg>","MobileIcon":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M7.75 13.75a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 0 1.5h-3a.75.75 0 0 1-.75-.75Z\"/><path fill-rule=\"evenodd\" d=\"M4.75 5.75a2.75 2.75 0 0 1 2.75-2.75h5a2.75 2.75 0 0 1 2.75 2.75v8.5a2.75 2.75 0 0 1-2.75 2.75h-5a2.75 2.75 0 0 1-2.75-2.75v-8.5Zm2.75-1.25c-.69 0-1.25.56-1.25 1.25v8.5c0 .69.56 1.25 1.25 1.25h5c.69 0 1.25-.56 1.25-1.25v-8.5c0-.69-.56-1.25-1.25-1.25h-.531a1 1 0 0 1-.969.75h-2a1 1 0 0 1-.969-.75h-.531Z\"/></svg>"};

  const ISO = "af al dz ad ao ag ar am au at az bs bh bd bb by be bz bj bt bo ba bw br bn bg bf bi cv kh cm ca cf td cl cn co km cg cd cr ci hr cu cy cz dk dj dm do ec eg sv gq er ee sz et fj fi fr ga gm ge de gh gr gd gt gn gw gy ht hn hk hu is in id ir iq ie il it jm jp jo kz ke ki kp kr kw kg la lv lb ls lr ly li lt lu mo mg mw my mv ml mt mh mr mu mx fm md mc mn me ma mz mm na nr np nl nz ni ne ng mk no om pk pw ps pa pg py pe ph pl pt qa ro ru rw kn lc vc ws sm st sa sn rs sc sl sg sk si sb so za ss es lk sd sr se ch sy tw tj tz th tl tg to tt tn tr tm tv ug ua ae gb us uy uz vu va ve vn ye zm zw".split(" ");
  const DIAL = { in: "91", us: "1", gb: "44", au: "61", ca: "1", pk: "92", np: "977", ae: "971", bd: "880", lk: "94", cn: "86", jp: "81", kr: "82", sg: "65", my: "60", id: "62", th: "66", vn: "84", ph: "63", sa: "966", qa: "974", kw: "965", om: "968", de: "49", fr: "33", it: "39", es: "34", nl: "31", be: "32", ch: "41", at: "43", se: "46", no: "47", dk: "45", fi: "358", ie: "353", pt: "351", pl: "48", gr: "30", ru: "7", tr: "90", il: "972", eg: "20", za: "27", ng: "234", ke: "254", br: "55", mx: "52", ar: "54", cl: "56", co: "57", nz: "64", hk: "852", tw: "886", af: "93", ir: "98", iq: "964" };

  let regionNames;
  try { regionNames = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) { /* old browser */ }
  const countryName = (code) => (regionNames ? regionNames.of(code.toUpperCase()) : code.toUpperCase());

  // ------------------------------------------------------------------
  // HELPERS
  // ------------------------------------------------------------------
  // el("div", {class, text, onclick, ...}, ...children)
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    Object.entries(props).forEach(([key, value]) => {
      if (value === undefined || value === null || value === false) return;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = String(value);
      else if (key === "css") node.style.cssText = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? "" : value);
    });
    node.append(...children.flat().filter((c) => c || c === 0));
    return node;
  }

  const button = (props, ...children) => el("button", { type: "button", ...props }, ...children);

  function icon(name) {
    if (!ICONS[name]) return null;
    const span = el("span", { class: "sf-icon", "aria-hidden": "true" });
    span.innerHTML = ICONS[name];
    return span;
  }

  function addAsset(tag, attrs) {
    const key = attrs.href || attrs.src;
    let node = document.querySelector(`[data-sf="${key}"]`);
    if (!node) {
      node = el(tag, { ...attrs, "data-sf": key });
      document.head.appendChild(node);
    }
    return node;
  }

  const normalizeType = (type) => String(type || "text").toLowerCase().trim().replace(/[\s-]+/g, "_");

  const shouldRender = (e) =>
    Boolean(e) && e.visible !== false && !(normalizeType(e.type) === "divider" && e.hideDivider);

  const getOptions = (list) =>
    (Array.isArray(list) ? list : []).map((o) =>
      o && typeof o === "object"
        ? { label: String(o.label ?? o.value ?? ""), value: String(o.value || o.label || ""), image: o.image?.url || o.image || "" }
        : { label: String(o), value: String(o), image: "" });

  function safeHTML(html) {
    const template = el("template");
    template.innerHTML = String(html || "");
    template.content.querySelectorAll("script,iframe,object,embed,form,meta,base,link").forEach((n) => n.remove());
    template.content.querySelectorAll("*").forEach((n) => {
      [...n.attributes].forEach(({ name, value }) => {
        const clean = value.replace(/[\u0000-\u0020]/g, "").toLowerCase();
        if (/^on/i.test(name) || name === "srcdoc" || clean.startsWith("javascript:")) n.removeAttribute(name);
      });
    });
    return template.content;
  }

  const rich = (html) => el("div", { class: "rich-text-preview" }, safeHTML(html));

  // A dropdown panel with optional search. Closes on outside click.
  function dropdown({ trigger, items, search, selected, onPick, images, showLabel = true }) {
    const list = el("div", { class: "sf-list" });
    const menu = el("div", { class: "sf-menu", hidden: true });
    const box = search && el("input", { type: "text", placeholder: search, autocomplete: "off" });

    function draw() {
      const query = box ? box.value.toLowerCase() : "";
      const found = items.filter((i) => i.label.toLowerCase().includes(query));
      list.replaceChildren(...found.map((item) =>
        button({
          class: `${images ? "sf-card" : "sf-opt"} ${selected() === item.value ? "is-on" : ""}`,
          onclick: () => { onPick(item); menu.hidden = true; },
        },
          item.image && el("img", { src: item.image, alt: item.label }),
          item.flag && el("span", { class: `fi fi-${item.flag}` }),
          showLabel && el("span", { text: item.label }))));
      if (!found.length) list.append(el("div", { class: "sf-desc", text: "No options found." }));
    }

    if (box) box.addEventListener("input", draw);
    menu.append(...[box, list].filter(Boolean));
    trigger.addEventListener("click", () => { draw(); menu.hidden = !menu.hidden; });
    const wrap = el("div", { class: images ? "sf-images" : "" }, menu);
    document.addEventListener("pointerdown", (event) => {
      const path = event.composedPath();
      if (!path.includes(menu) && !path.includes(trigger)) menu.hidden = true;
    });
    return wrap;
  }

  // ------------------------------------------------------------------
  // FIELD RENDERING
  // ctx.values[id] is the answer, ctx.checks[id]() returns an error.
  // ------------------------------------------------------------------
  function renderField(field, ctx) {
    const type = normalizeType(field.type);
    const id = field.id ?? `sf-auto-${++uid}`;
    const domId = `sf-${++uid}`;
    const label = String(field.label || field.name || "Untitled field").slice(0, LABEL_LIMIT);
    const required = Boolean(field.required);
    const placeholder = field.placeholder || "";
    const initial = field.defaultValue ?? "";
    const iconName = field.selectIcon || field.settings?.selectIcon;
    
    const wrap = el("div", { class: "preview-element", "data-field": id });
    String(field.customClass || "").split(/\s+/).filter((c) => /^[a-zA-Z_-][\w-]*$/.test(c))
      .forEach((c) => wrap.classList.add(c));

    const star = () => required && el("span", { class: "preview-input-shell__required", text: " *" });
    const title = (text = label) => !field.hideLabel && el("div", { class: "sf-title" },
      el("label", { for: domId, text }), required && el("span", { text: "*", css: "color:var(--scheme-button)" }));
    const desc = (text = field.description) => text && el("p", { class: "sf-desc", text });
    const add = (...nodes) => wrap.append(...nodes.flat().filter(Boolean));
    // Register the answer and its validation.
    function answer(value, check) {
      ctx.values[id] = value;
      ctx.checks[id] = () => {
        const v = ctx.values[id];
        const empty = v === "" || v === false || v == null ||
          (typeof v === "object" && !Object.keys(v).length);
        if (required && empty) return "This field is required.";
        return (!empty && check?.(v)) || "";
      };
    }
    const set = (value) => {
      ctx.values[id] = value;
      wrap.querySelector(":scope > .sf-error")?.remove();
    };

    // Same markup as PreviewInputShell in PreviewField.jsx
    function shell(control, { text = label, lead, description = field.description, cls = "", contentCls = "", filled, css, plain } = {}) {
      const show = !field.hideLabel && !plain;
      const lbl = (c) => show && el(c === "preview-input-shell__label" ? "div" : "span", { class: c },
        el("label", { for: domId }, text, star()));
      const left = lead || (icon(iconName) && el("div", { class: "preview-input-shell__icon" }, icon(iconName)));
      const box = el("div", { class: `preview-input-shell ${cls}`, css },
        left, el("div", { class: `preview-input-shell__content ${contentCls}` }, lbl("preview-input-shell__floating-label"), control));
      const sync = (event) => {
        if (event.target.matches(".preview-text-input,.preview-date-input,.preview-native-textarea")) {
          box.classList.toggle("preview-input-shell--has-value", Boolean(event.target.value));
        }
      };
      box.addEventListener("input", sync);
      box.addEventListener("change", sync);
      if (filled || box.querySelector(".preview-text-input,.preview-date-input,.preview-native-textarea")?.value) {
        box.classList.add("preview-input-shell--has-value");
      }
      return el("div", { class: "preview-input-shell-wrapper" },
        lbl("preview-input-shell__label"), box,
        description && el("div", { class: "preview-input-shell__description" }, desc(description)));
    }

    const textBox = (input, suffix) => el("div", { class: "preview-text-input-wrapper" },
      el("div", { class: "preview-text-input__container" }, input,
        suffix && el("div", { class: "preview-text-input__suffix" }, suffix)));

    const lengthLimits = () => ({
      min: Number(field.limitCharacters ? field.minCharacters : field.minLength) || 0,
      max: Number(field.limitCharacters ? field.maxCharacters : field.maxLength) || 0,
    });

    function textCheck(v) {
      const { min, max } = lengthLimits();
      if (min && v.length < min) return `Enter at least ${min} characters.`;
      if (max && v.length > max) return `Enter no more than ${max} characters.`;
      if (type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Enter a valid email address.";
      if (type === "url" && !/^https?:\/\/\S+\.\S+$/i.test(v)) return "Enter a valid URL.";
      if (["name", "first_name", "last_name"].includes(type) && !/^[\p{L}\p{M}\s'.-]+$/u.test(v)) return "Enter a valid name.";
      return "";
    }

    // Input with optional "confirm" twin and password eye.
    function textInput(inputType, extra = {}) {
      const max = lengthLimits().max;
      const input = el("input", {
        id: domId, class: "preview-text-input", type: inputType, placeholder, maxlength: max || null, ...extra,
        oninput: () => {
          if (type === "number") input.value = input.value.replace(/[^0-9]/g, "");
          set(input.value);
        },
      });
      input.value = initial;
      return input;
    }

    function withEye(input) {
      const eye = button({ class: "password-visibility-button", "aria-label": "Show password" }, icon("ViewIcon"));
      eye.addEventListener("click", () => {
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        eye.replaceChildren(icon(show ? "HideIcon" : "ViewIcon"));
      });
      return textBox(input, eye);
    }

    function selectButton(text, items, extra, chosen) {
      const caption = el("span", {
        class: `sf-ellipsis preview-input-shell__${chosen ? "selected-value" : "placeholder"}`, text });
      const flag = el("span", { class: "preview-country-flag", hidden: true });
      const setFlag = (item) => {
        if (!item?.flag) return;
        flag.hidden = false;
        flag.className = `fi fi-${item.flag} preview-country-flag`;
      };
      setFlag(chosen);
      const content = extra?.country
        ? el("span", { class: "preview-country-selected-row" }, flag, caption) : caption;
      if (extra?.country) caption.classList.add("preview-country-selected-name");
      const trigger = button({ class: "sf-trigger", id: domId }, content, el("span", { text: "▾" }));
      const panel = dropdown({
        trigger, items, ...extra,
        selected: () => ctx.values[id],
        onPick: (item) => {
          set(item.value);
          caption.textContent = item.label;
          caption.classList.replace("preview-input-shell__placeholder", "preview-input-shell__selected-value");
          trigger.closest(".preview-input-shell").classList.add("preview-input-shell--has-value");
          setFlag(item);
        },
      });
      return el("div", { css: "position:relative;width:100%;height:40px" }, trigger, panel);
    }

    // Same markup as PreviewChoiceShell
    function choiceGroup(multiple) {
      const options = getOptions(field.options);
      const max = Number(field.maxSelections) || 0;
      const picked = new Set([].concat(initial).filter(Boolean).map(String));
      const cols = Number(field.optionsPerLine) || 1;
      const list = el("div", { class: "preview-choice-shell__options",
        css: `display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:8px` });
      if (field.otherOption) options.push({ label: field.otherLabel || "Other", value: "__other__" });
      const other = el("input", { type: "text", class: "preview-special-button-other-input",
        placeholder: field.otherPlaceholder || "Please specify", hidden: true });
      const boxes = [];
      const sync = () => {
        const values = boxes.filter((b) => b.checked).map((b) => (b.value === "__other__" ? other.value : b.value));
        other.hidden = !boxes.some((b) => b.checked && b.value === "__other__");
        boxes.forEach((b) => { b.disabled = multiple && max > 0 && !b.checked && values.length >= max; });
        set(multiple ? values : values[0] || "");
      };
      options.forEach((o) => {
        const box = el("input", { type: multiple ? "checkbox" : "radio", name: domId, value: o.value, onchange: sync });
        box.checked = picked.has(o.value);
        boxes.push(box);
        list.append(el("label", { class: multiple ? "preview-choice-checkbox" : "preview-choice-radio",
          css: "display:flex;align-items:center;gap:8px;cursor:pointer" }, box, el("span", { text: o.label })));
      });
      other.addEventListener("input", sync);
      answer(multiple ? [...picked] : [...picked][0] || "");
      add(el("div", { class: "preview-choice-shell-wrapper" },
        !field.hideLabel && el("div", { class: "preview-choice-shell__label" },
          el("label", { text: label }), required && el("span", { class: "preview-choice-shell__required", text: "*" })),
        list, other,
        field.description && el("div", { class: "preview-choice-shell__description" }, desc())));
    }

    // Row of toggle buttons (button field, rating level, emoji, swatch).
    function toggles(items, cls, { multiple, container = "sf-row-wrap", cell } = {}) {
      const box = el("div", { class: container });
      const nodes = items.map((item) => {
        const node = button({ class: cls, "aria-pressed": "false", "aria-label": item.aria }, item.content);
        node.addEventListener("click", () => {
          const current = [].concat(ctx.values[id] || []);
          const next = multiple
            ? current.includes(item.value) ? current.filter((v) => v !== item.value) : [...current, item.value]
            : item.value;
          set(next);
          paint();
        });
        box.append(cell ? el("div", { class: "sf-cell" }, node, cell(item)) : node);
        return node;
      });
      function paint() {
        const current = [].concat(ctx.values[id] || []);
        nodes.forEach((node, i) => {
          const on = current.includes(items[i].value);
          node.classList.toggle("is-on", on);
          node.classList.toggle("is-selected", on);
          node.setAttribute("aria-pressed", String(on));
        });
      }
      paint();
      return box;
    }

    switch (type) {
      case "email": {
        const main = textInput("email", { autocomplete: "email" });
        answer(String(initial), textCheck);
        add(shell(textBox(main)));
        if (field.confirmEmail) {
          const confirm = el("input", { class: "preview-text-input", type: "email", placeholder: field.confirmEmailPlaceholder || "Confirm your email" });
          const base = ctx.checks[id];
          ctx.checks[id] = () => base() || (confirm.value !== main.value ? "Email addresses do not match." : "");
          add(shell(textBox(confirm), { text: field.confirmEmailLabel || "Confirm email", description: field.confirmEmailDescription }));
        }
        break;
      }
      case "password": {
        const main = textInput("password", { autocomplete: "new-password" });
        answer(String(initial), textCheck);
        add(shell(withEye(main)));
        if (field.confirmPassword) {
          const confirm = el("input", { class: "preview-text-input", type: "password", placeholder: field.confirmPasswordPlaceholder || "Confirm your password" });
          const base = ctx.checks[id];
          ctx.checks[id] = () => base() || (confirm.value !== main.value ? "Passwords do not match." : "");
          add(shell(withEye(confirm), { text: field.confirmPasswordLabel || "Confirm Password", description: field.confirmPasswordDescription }));
        }
        break;
      }
      case "phone": {
        addAsset("link", { rel: "stylesheet", href: "https://cdn.jsdelivr.net/npm/flag-icons@7/css/flag-icons.min.css" });
        const show = field.showCountryCode !== false && field.showPhoneCountry !== false;
        let code = String(field.defaultCountry || "in").toLowerCase();
        const input = el("input", { id: domId, class: "preview-text-input", type: "tel", placeholder, autocomplete: "tel" });
        const report = () => {
          const number = input.value.trim();
          set(number && show ? `+${DIAL[code] || ""} ${number}` : number);
        };
        input.addEventListener("input", () => { input.value = input.value.replace(/[^0-9\s()-]/g, ""); report(); });
        answer("");
        let lead;
        if (show) {
          const flag = el("span", { class: `fi fi-${code}` });
          const dial = el("span", { text: `+${DIAL[code] || ""}` });
          const trigger = button({ class: "sf-trigger", style: "width:auto;min-width:80px;padding:0 10px;gap:6px;border-right:1px solid #D8DADD", "aria-label": "Country code" }, flag, dial, el("span", { text: "▾" }));
          const panel = dropdown({
            trigger,
            items: Object.keys(DIAL).map((c) => ({ value: c, flag: c, label: `${countryName(c)} +${DIAL[c]}` })),
            selected: () => code,
            onPick: (item) => {
              code = item.value;
              flag.className = `fi fi-${code}`;
              dial.textContent = `+${DIAL[code]}`;
              report();
            },
          });
          lead = el("div", { class: "preview-input-shell__leading", css: "position:relative" }, trigger, panel);
        }
        add(shell(textBox(input), { lead, css: "height:40px;min-height:40px;overflow:visible" }));
        break;
      }
      case "country": {
        if (field.showFlags) addAsset("link", { rel: "stylesheet", href: "https://cdn.jsdelivr.net/npm/flag-icons@7/css/flag-icons.min.css" });
        const items = ISO.map((c) => ({ value: c, label: countryName(c), flag: field.showFlags ? c : "" }))
          .sort((a, b) => a.label.localeCompare(b.label));
        const found = items.find((i) => i.value === String(initial).toLowerCase() || i.label === initial);
        answer(found?.value || "");
        const text = found?.label || (placeholder && placeholder.toLowerCase() !== label.toLowerCase() ? placeholder : "Select country");
        add(shell(selectButton(text, items, { country: true, search: field.enableSearch && "Search countries..." }, found),
          { cls: "preview-country-dropdown-shell", filled: Boolean(found), css: "overflow:visible" }));
        break;
      }
      case "dropdown":
      case "select":
      case "image_dropdown": {
        const images = type === "image_dropdown";
        const items = getOptions(field.options).filter((o) => !images || o.image);
        const found = items.find((o) => o.value === initial);
        answer(found?.value || "");
        add(shell(selectButton(found?.label || (!images && placeholder) || (images ? "Select an option" : "Please select"), items, {
          images,
          showLabel: !images || field.showOptionLabel !== false,
          search: !images && field.selectWithSearch && "Search options...",
        }, found), { cls: `preview-${images ? "image" : "standard"}-dropdown-shell`, filled: Boolean(found), css: "overflow:visible" }));
        break;
      }
      case "checkbox":
      case "checkboxes":
      case "checkbox_group":
        choiceGroup(true);
        break;
      case "radio":
      case "radio_button":
      case "radio_group":
        choiceGroup(false);
        break;
      case "consent": {
        const box = el("input", { type: "checkbox", id: domId, class: "preview-consent__input" });
        const mark = el("span", { class: "preview-consent__checkbox" });
        box.checked = Boolean(initial);
        const paint = () => { mark.textContent = box.checked ? "✓" : ""; };
        box.addEventListener("change", () => { set(box.checked); paint(); });
        paint();
        answer(box.checked);
        add(el("div", { class: "preview-consent-wrapper" },
          el("label", { class: "preview-consent" }, box, mark,
            el("span", { class: "preview-consent__label rich-text-preview" },
              safeHTML(field.content || "<p>I agree to terms and conditions.</p>"))),
          desc()));
        break;
      }
      case "button": {
        const multiple = Boolean(field.allowMultiple);
        const items = getOptions(field.options).map((o) => ({ value: o.value, content: o.label }));
        if (field.otherOption) items.push({ value: "__other__", content: field.otherLabel || "Other" });
        answer(multiple ? [] : "");
        const group = toggles(items, "preview-special-button", { multiple, container: "preview-special-button-options" });
        const other = el("input", { type: "text", class: "preview-special-button-other-input",
          placeholder: field.otherPlaceholder || "Please specify", hidden: true });
        let otherPicked = false;
        group.addEventListener("click", (event) => {
          const node = event.target.closest("button");
          if (!node) return;
          otherPicked = group.lastElementChild.classList.contains("is-selected");
          other.hidden = !otherPicked;
        });
        other.addEventListener("input", () => { ctx.otherText[id] = other.value; });
        add(el("div", { class: "preview-special-button-wrapper" }, group, other, desc()));
        break;
      }
      case "date": {
        const format = field.format || field.dateFormatType || "date";
        const input = el("input", { id: domId, class: "preview-date-input", type: "text", readonly: true,
          placeholder: placeholder || (format === "time" ? "Select time" : format === "date_time" ? "Select date and time" : "Select date") });
        answer("");
        add(shell(input, { cls: "preview-date-picker-shell" }));
        const base = "https://cdn.jsdelivr.net/npm/flatpickr@4/dist/";
        addAsset("link", { rel: "stylesheet", href: `${base}flatpickr.min.css` });
        const script = addAsset("script", { src: `${base}flatpickr.min.js` });
        const start = () => window.flatpickr && !input._flatpickr && window.flatpickr(input, {
          enableTime: format !== "date",
          noCalendar: format === "time",
          dateFormat: format === "time" ? "h:i K" : format === "date_time" ? "Y-m-d h:i K" : "Y-m-d",
          disableMobile: true,
          defaultDate: initial || null,
          onChange: (_, text) => set(text),
        });
        if (window.flatpickr) start();
        else script.addEventListener("load", start);
        break;
      }
      case "textarea": {
        const max = lengthLimits().max;
        const count = field.limitCharacters && el("p", { class: "sf-desc" });
        const area = el("textarea", { id: domId, class: "preview-native-textarea", placeholder, rows: 4, maxlength: max || null });
        const update = () => { if (count) count.textContent = max ? `${area.value.length} / ${max}` : `${area.value.length} characters`; };
        area.addEventListener("input", () => { set(area.value); update(); });
        area.value = initial;
        answer(String(initial), textCheck);
        update();
        add(shell(area, { cls: "preview-textarea-shell" }), count);
        break;
      }
      case "quantity": {
        const min = Number(field.min ?? 0);
        const max = Number(field.max ?? 999);
        const clamp = (v) => Math.min(max, Math.max(min, Number(v) || 0));
        const input = el("input", { id: domId, type: "number", class: "preview-quantity-value", min, max });
        const down = button({ text: "−", "aria-label": "Decrease quantity", onclick: () => update(Number(input.value) - 1) });
        const up = button({ text: "+", "aria-label": "Increase quantity", onclick: () => update(Number(input.value) + 1) });
        const update = (v) => {
          input.value = clamp(v);
          set(Number(input.value));
          down.disabled = Number(input.value) <= min;
          up.disabled = Number(input.value) >= max;
        };
        input.addEventListener("change", () => update(input.value));
        answer(clamp(initial));
        update(ctx.values[id]);
        add(el("div", { class: "preview-input-shell-wrapper preview-quantity-wrapper" },
          !field.hideLabel && el("div", { class: "preview-input-shell__label" }, label, star()),
          el("div", { class: "preview-input-shell preview-quantity-shell" }, down, input, up),
          desc()));
        break;
      }
      case "repeater": {
        const min = Number(field.minItems) || 1;
        const max = Number(field.maxItems) || 5;
        const items = Array(min).fill("");
        const rows = el("div", { class: "sf-stack" });
        const count = el("p", { class: "sf-desc" });
        const more = button({ class: "preview-special-button", css: "align-self:flex-start", text: field.addButtonText || "Add more", onclick: () => { items.push(""); draw(); } });
        function draw() {
          rows.replaceChildren(...items.map((item, i) => {
            const input = el("input", { type: "text", class: "preview-special-button-other-input", css: "flex:1;margin:0", placeholder: `${placeholder || "Enter value"} ${i + 1}` });
            input.value = item;
            input.addEventListener("input", () => { items[i] = input.value; set(items.filter(Boolean)); });
            return el("div", { class: "sf-row-wrap" }, input,
              items.length > min && button({ class: "preview-file-upload-remove", "aria-label": "Remove item", onclick: () => { items.splice(i, 1); draw(); } }, icon("DeleteIcon")));
          }));
          more.hidden = items.length >= max;
          count.textContent = `${items.length} / ${max} items`;
          set(items.filter(Boolean));
        }
        answer([]);
        draw();
        add(title(), rows, more, count, desc());
        break;
      }
      case "rating_level": {
        const max = Number(field.maxLevel) || 5;
        const list = Array.from({ length: max }, (_, i) => i + 1);
        answer(Number(initial) || "");
        add(title(), toggles(list.map((n) => ({ value: n, content: String(n) })), "sf-level"),
          el("div", { class: "sf-between" }, el("span", { text: field.lowLabel || "" }), el("span", { text: field.highLabel || "" })), desc());
        // Levels up to the chosen one are highlighted.
        const nodes = [...wrap.querySelectorAll(".sf-level")];
        const paint = () => nodes.forEach((n, i) => n.classList.toggle("is-on", i < ctx.values[id]));
        nodes.forEach((n) => n.addEventListener("click", paint));
        paint();
        break;
      }
      case "rating_star": {
        const max = Math.max(1, Math.min(Number(field.maxLevel) || 5, 10));
        const color = field.ratingColor || "#FFB800";
        const custom = field.customRatingIcon;
        const items = Array.from({ length: max }, (_, i) => ({
          value: i + 1, aria: `${i + 1} stars`, content: (custom && icon(custom)) || "★",
        }));
        answer(Number(initial) || "");
        const stars = toggles(items, "rating-star-button", {
          container: "sf-stars",
          cell: (item) => field.showNumberUnderIcon && el("span", { text: item.value }),
        });
        stars.style.cssText = "display:flex;width:100%;gap:6px;align-items:center";
        stars.querySelectorAll(".sf-cell").forEach((c) => { c.style.cssText = "flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:8px"; });
        add(title(), stars, desc());
        const nodes = [...wrap.querySelectorAll(".rating-star-button")];
        nodes.forEach((n) => { n.style.cssText = "width:100%;aspect-ratio:1/1;border:0;background:transparent;padding:2px;display:flex;align-items:center;justify-content:center;line-height:1;overflow:hidden;cursor:pointer"; });
        const paint = () => nodes.forEach((n, i) => { n.style.color = i < ctx.values[id] ? color : "#C9CCCF"; });
        nodes.forEach((n) => n.addEventListener("click", paint));
        paint();
        break;
      }
      case "feedback": {
        const emojis = field.feedbackEmojis || field.emojis || ["😞", "😐", "🙂", "😊", "😍"];
        const multiple = Boolean(field.allowMultiple);
        answer(multiple ? [] : "");
        const faces = toggles(emojis.map((e) => ({ value: e, content: e })), "feedback-emoji-button", {
          multiple, container: "sf-stars", cell: () => null,
        });
        faces.style.cssText = "display:flex;width:100%;gap:9px";
        faces.querySelectorAll(".sf-cell").forEach((c) => { c.style.cssText = "flex:1 1 0;min-width:0;display:flex;justify-content:center"; });
        const paintFaces = () => faces.querySelectorAll("button").forEach((n) => {
          const on = n.classList.contains("is-on");
          n.style.cssText = `width:100%;max-width:90px;aspect-ratio:1/1;padding:2px;border-radius:8px;line-height:1;overflow:hidden;cursor:pointer;background:${on ? "#EAF1EF" : "transparent"};border:${on ? "2px solid #2E4E49" : "1px solid transparent"}`;
        });
        faces.addEventListener("click", paintFaces);
        paintFaces();
        add(title(), field.content && el("p", { text: field.content }), faces, desc());
        break;
      }
      case "color_swatch": {
        const colors = Array.isArray(field.colors) ? field.colors : ["#E53935", "#1E88E5", "#43A047", "#FDD835"];
        answer(String(initial));
        add(title(), toggles(colors.map((c) => ({ value: c, aria: `Select ${c}`, content: "" })), "sf-swatch"), desc());
        wrap.querySelectorAll(".sf-swatch").forEach((n, i) => { n.style.background = colors[i]; });
        break;
      }
      case "color_picker": {
        const start = /^#[0-9a-f]{6}$/i.test(initial) ? initial : "#000000";
        const text = el("span", { text: start });
        const input = el("input", { id: domId, type: "color", css: "width:36px;height:30px;border:0;padding:0;background:none" });
        input.value = start;
        input.addEventListener("input", () => { set(input.value); text.textContent = input.value; });
        answer(start);
        add(shell(el("div", { class: "sf-row-wrap", css: "height:100%;padding:0 12px" }, input, text),
          { cls: "preview-color-picker-shell", contentCls: "preview-color-picker-content" }));
        break;
      }
      case "range_slider": {
        const min = Number(field.min ?? 0);
        const max = Number(field.max ?? 100);
        const input = el("input", { id: domId, class: "preview-range-slider", type: "range", min, max, step: field.step ?? 1 });
        input.value = initial !== "" ? initial : min;
        const text = field.showRangeValue && el("p", { class: "sf-desc", text: input.value });
        input.addEventListener("input", () => { set(Number(input.value)); if (text) text.textContent = input.value; });
        answer(Number(input.value));
        add(title(), input, text, desc());
        break;
      }
      case "switch": {
        const on = field.onText || "On";
        const off = field.offText || "Off";
        answer(Boolean(initial));
        const text = el("span", { text: initial ? on : off });
        const toggle = button({ id: domId, class: `preview-switch ${initial ? "is-on" : ""}`, role: "switch", "aria-checked": String(Boolean(initial)) }, el("span", { class: "preview-switch__thumb" }));
        toggle.addEventListener("click", () => {
          const isOn = toggle.classList.toggle("is-on");
          toggle.setAttribute("aria-checked", String(isOn));
          text.textContent = isOn ? on : off;
          set(isOn);
        });
        add(title(), el("div", { class: "sf-row-wrap" }, toggle, text), desc());
        break;
      }
      case "matrix": {
        const questions = getOptions(field.questions || field.matrixQuestions);
        const answers = getOptions(field.answers || field.matrixAnswers);
        const multiple = Boolean(field.allowMultiple);
        const result = {};
        answer(result, () => (required && Object.keys(result).length < questions.length ? "Answer every question." : ""));
        const body = questions.map((q, qi) => el("tr", {}, el("th", { text: q.label }), answers.map((a) => {
          const input = el("input", { type: multiple ? "checkbox" : "radio", name: `${domId}-${qi}`, "aria-label": `${q.label}: ${a.label}` });
          input.addEventListener("change", () => {
            if (!multiple) result[q.value] = a.value;
            else {
              const list = (result[q.value] || []).filter((v) => v !== a.value);
              if (input.checked) list.push(a.value);
              if (list.length) result[q.value] = list;
              else delete result[q.value];
            }
            set(result);
          });
          return el("td", {}, input);
        })));
        add(title(), el("div", { class: "sf-table" }, el("table", { class: "sf-matrix", css: `min-width:${Math.max(420, 150 + answers.length * 90)}px` },
          el("thead", {}, el("tr", {}, el("th", { text: "Questions" }), answers.map((a) => el("th", { text: a.label })))),
          el("tbody", {}, body))), desc());
        break;
      }
      case "image_options": {
        const max = Number(field.maxImages) || 5;
        let files = [];
        const body = el("div", { css: "width:100%" });
        const count = el("p", { class: "preview-image-options-counter" });
        const input = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true });
        const browseText = el("span");
        const browse = el("label", { class: "preview-image-options-browse" }, browseText, input);
        function draw() {
          body.replaceChildren(files.length
            ? el("div", { class: "preview-image-options-grid" }, files.map((f, i) =>
              el("div", { class: "preview-image-options-card" },
                el("img", { src: f.url, alt: `Selected image ${i + 1}` }),
                button({ class: "preview-image-options-remove", text: "×", "aria-label": `Remove image ${i + 1}`,
                  onclick: () => { URL.revokeObjectURL(f.url); files.splice(i, 1); draw(); } }))))
            : el("div", { class: "preview-image-options-empty" },
              icon("ImageIcon"),
              el("p", { class: "preview-image-options-title", text: placeholder || "Add your images" }),
              el("p", { class: "preview-image-options-hint", text: `Choose up to ${max} images to display as options.` })));
          browseText.textContent = files.length ? "Add more images" : "Browse images";
          browse.hidden = files.length >= max;
          count.textContent = `${files.length} / ${max} images selected`;
          set(files.map((f) => f.name));
        }
        input.addEventListener("change", () => {
          [...input.files].filter((f) => f.type.startsWith("image/")).slice(0, max - files.length)
            .forEach((f) => files.push({ name: f.name, url: URL.createObjectURL(f) }));
          input.value = "";
          draw();
        });
        answer([]);
        draw();
        add(el("div", { class: "preview-image-options-wrapper" },
          !field.hideLabel && el("label", { class: "preview-image-options-label" }, label, star()),
          el("div", { class: "preview-image-options-box" }, body, browse, count),
          desc()));
        break;
      }
      case "file":
      case "image":
      case "file_upload": {
        const multiple = Boolean(field.allowMultiple || field.multiple);
        const types = [].concat(field.acceptedFileTypes || []).filter(Boolean);
        let files = [];
        const input = el("input", { id: domId, type: "file", class: "preview-file-upload-input", multiple,
          accept: types.map((t) => (/[./]/.test(t) ? t : `.${t}`)).join(",") || null });
        const body = el("div", { css: "width:100%" });
        function draw() {
          body.replaceChildren(files.length
            ? el("div", { class: "preview-file-upload-list" }, files.map((f, i) =>
              el("div", { class: "preview-file-upload-card" },
                f.url ? el("div", { class: "preview-file-upload-image" }, el("img", { src: f.url, alt: f.name }))
                  : el("div", { class: "preview-file-upload-file-icon", text: "FILE" }),
                el("div", { class: "preview-file-upload-file-details" },
                  el("span", { class: "preview-file-upload-filename", text: f.name }),
                  button({ class: "preview-file-upload-remove", text: "×", "aria-label": `Remove ${f.name}`,
                    onclick: () => { files.splice(i, 1); draw(); } })),
                el("p", { class: "preview-file-upload-size",
                  text: f.size >= 1048576 ? `${(f.size / 1048576).toFixed(2)} MB` : `${(f.size / 1024).toFixed(1)} KB` }))))
            : el("div", { class: "preview-file-upload-empty" },
              el("p", { class: "preview-file-upload-placeholder", text: placeholder || "Choose file or drag here" }),
              el("p", { class: "preview-file-upload-hint",
                text: types.length ? `Supported formats: ${types.join(", ").toUpperCase()}` : field.hint || "PNG, GIF, SVG." })));
          set(files.map((f) => f.name));
        }
        const pick = (list) => {
          const next = [...list].map((f) => ({ name: f.name, size: f.size,
            url: f.type.startsWith("image/") ? URL.createObjectURL(f) : "" }));
          files = multiple ? files.concat(next) : next.slice(0, 1);
          input.value = "";
          draw();
        };
        input.addEventListener("change", () => pick(input.files));
        answer([]);
        draw();
        add(el("div", { class: "preview-file-upload-wrapper" },
          !field.hideLabel && el("label", { class: "preview-file-upload-label" }, field.label ? label : "Attachments", star()),
          el("div", { class: "preview-file-upload-box",
            ondragover: (e) => e.preventDefault(),
            ondrop: (e) => { e.preventDefault(); pick(e.dataTransfer.files); } },
            input, body,
            button({ class: "preview-file-upload-browse", text: field.buttonText || "Browse file", onclick: () => input.click() })),
          desc()));
        break;
      }
      case "signature": {
        const canvas = el("canvas", { class: "sf-sign", width: 600, height: 150, "aria-label": "Signature pad" });
        const pen = canvas.getContext("2d");
        let drawing = false;
        const point = (e) => {
          const box = canvas.getBoundingClientRect();
          return [(e.clientX - box.left) * (canvas.width / box.width), (e.clientY - box.top) * (canvas.height / box.height)];
        };
        canvas.addEventListener("pointerdown", (e) => { drawing = true; canvas.setPointerCapture(e.pointerId); pen.lineWidth = 2; pen.beginPath(); pen.moveTo(...point(e)); });
        canvas.addEventListener("pointermove", (e) => { if (drawing) { pen.lineTo(...point(e)); pen.stroke(); } });
        canvas.addEventListener("pointerup", () => { drawing = false; set(canvas.toDataURL()); });
        answer("");
        add(title(), canvas, button({ class: "preview-special-button", text: "Clear", onclick: () => { pen.clearRect(0, 0, 600, 150); set(""); } }), desc());
        break;
      }
      case "product": {
        // Needs product details from the backend: field.products = [{id,title,image,price}]
        const products = field.products || field.selectedProducts || [];
        const multiple = Boolean(field.allowMultiple);
        answer(multiple ? [] : "");
        const items = products.filter((p) => p && p.title).map((p) => ({
          value: p.id,
          content: el("span", {},
            field.showProductImage !== false && p.image && el("img", { src: p.image.url || p.image, alt: p.title }),
            el("div", {}, el("div", { text: p.title }), field.showProductPrice !== false && p.price && el("strong", { text: p.price }))),
        }));
        add(title(), items.length
          ? toggles(items, "sf-product", { multiple, container: `sf-products ${field.productLayout === "list" ? "is-list" : ""}` })
          : el("p", { class: "sf-desc", text: "No products available." }), desc());
        break;
      }
      case "heading": {
        const tag = /^h[1-6]$/.test(field.headingTag) ? field.headingTag : "h2";
        add(el(tag, { class: "preview-heading-content", text: field.content || "Heading" }), desc());
        break;
      }
      case "paragraph":
        add(rich(field.content || `<p>${label}</p>`), desc());
        break;
      case "html":
        add(title(), rich(field.customCode), desc());
        break;
      case "divider": {
        const line = el("hr", { css: "border:none;width:100%;margin:0" });
        line.style.borderTop = `2px ${field.dividerStyle || "solid"} ${field.dividerColor || "currentColor"}`;
        add(line);
        break;
      }
      case "hidden":
        // Not shown to customers, but its value is still submitted.
        ctx.values[id] = initial;
        wrap.hidden = true;
        break;
      default: {
        const types = { number: "text", url: "url", time: "time", date_time: "datetime-local" };
        const input = textInput(types[type] || "text", type === "number" ? { inputmode: "numeric" } : {});
        answer(String(initial), textCheck);
        add(shell(textBox(input)));
      }
    }
    return wrap;
  }

  // ------------------------------------------------------------------
  // PAGE (same order as LivePreview.jsx)
  // ------------------------------------------------------------------
  function renderRows(page, ctx) {
    const box = el("div", { class: "preview-standalone-elements" });
    const roots = (page.rootElements || []).filter(shouldRender);
    const standalone = (e) => {
      const node = renderField(e, ctx);
      const width = Math.min(100, Math.max(1, Number(e.columnWidth) || 100));
      node.style.width = `${width}%`;
      return node;
    };
    const rendered = new Set();

    (page.rows || []).filter((row) => row.visible !== false).forEach((row) => {
      const items = [
        ...(row.fields || []).map((e) => ({ e, key: `field-${e.id}` })),
        ...(row.elements || []).map((e) => ({ e, key: `element-${e.id}` })),
      ].filter(({ e }) => shouldRender(e));
      const order = row.itemOrder || [];
      const rank = (key) => (order.indexOf(key) === -1 ? Infinity : order.indexOf(key));
      items.sort((a, b) => (rank(a.key) === rank(b.key) ? 0 : rank(a.key) - rank(b.key)));
      if (!items.length) return;
      rendered.add(String(row.id));

      roots.filter((e) => String(e.insertBeforeRowId) === String(row.id)).forEach((e) => box.append(standalone(e)));
      box.append(el("div", { class: "preview-row" }, el("div", { class: "preview-row-grid" }, items.map(({ e }) => {
        const node = renderField(e, ctx);
        const width = Math.min(100, Math.max(1, Number(e.columnWidth) || 100));
        node.style.setProperty("--element-column-width", `${width}%`);
        return node;
      }))));
      roots.filter((e) => String(e.insertAfterRowId) === String(row.id)).forEach((e) => box.append(standalone(e)));
    });

    roots.filter((e) => {
      const anchor = e.insertBeforeRowId || e.insertAfterRowId;
      return !anchor || !rendered.has(String(anchor));
    }).forEach((e) => box.append(standalone(e)));
    return el("div", { class: "preview-root-drop-area" }, box);
  }

  function renderHeader(header, pages, index) {
    if (!header || header.visible === false || header.showHeader === false) return null;
    const sizes = { h1: 36, h2: 30, h3: 24, h4: 20, h5: 18, h6: 16 };
    const tag = sizes[String(header.headingTag).toLowerCase()] ? String(header.headingTag).toLowerCase() : "h2";
    const box = el("div", { css: "width:100%;color:var(--scheme-text)" });
    box.style.textAlign = header.alignment || "left";
    const heading = el(tag, { text: header.title || "Contact us", css: "margin:0;font-weight:100;line-height:1.3" });
    heading.style.fontSize = `${Number(header.headingFontSize) || sizes[tag]}px`;
    heading.style.color = header.headingColor || "var(--scheme-text)";
    box.append(heading);
    if (header.description) {
      const description = rich(header.description);
      description.style.marginTop = "8px";
      box.append(description);
    }
    // Simple stand-in for FormProgressIndicator.jsx
    if (pages.length > 1) box.append(el("div", { class: "sf-desc", text: `Step ${index + 1} of ${pages.length}` }));
    return el("div", { class: "preview-element preview-fixed-element", css: "margin-bottom:10px" }, box);
  }

  // ------------------------------------------------------------------
  // COMPLETE FORM
  // ------------------------------------------------------------------
  function renderForm(container, form, formId) {
    const data = form.formData || {};
    const look = data.formAppearance || {};
    const afterSubmit = data.afterSubmit || form.afterSubmit || {};
    const pages = (data.pages || []).filter((p) => p.visible !== false);
    const fieldStyle = look.fieldStyle || "material-filled";
    const layout = look.formLayout || "inline";
    const font = String(look.fontFamily || "Roboto").replace(/["';{}<>]/g, "");

    if (!pages.length) {
      container.replaceChildren(el("p", { class: "sf-error", text: "This form has no visible pages." }));
      return;
    }
    addAsset("link", { rel: "stylesheet", href: `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, "+")}:wght@100;400;500;600&display=swap` });

    const position = look.imagePosition || "none";
    const root = el("div", { class: [
      "live-preview", "live-preview--customer", `live-preview--${look.theme || "classic"}`,
      `live-preview--layout-${layout}`, `live-preview--color-${look.colorScheme || "default"}`,
      `live-preview--field-${fieldStyle}`, `live-preview--text-${look.textSize || "medium"}`,
      `live-preview--image-${position}`, look.cardStyle ? "live-preview--card" : "",
    ].join(" ") });
    root.style.fontFamily = `"${font}", sans-serif`;

    // Colours. Custom schemes from getActiveColorScheme.js are not included.
    const sage = look.colorScheme === "sage";
    const isDefault = !look.colorScheme || look.colorScheme === "default";
    const scheme = {
      bg: "#ffffff", text: "#303030", btn: sage ? "#2E4E49" : "#303030", label: "#ffffff",
      outline: sage ? "#2E4E49" : "#303030", input: isDefault ? "#ECECEC" : "#F6F6F7",
    };
    const vars = {
      "--scheme-background": scheme.bg, "--scheme-text": scheme.text, "--scheme-button": scheme.btn,
      "--scheme-button-label": scheme.label, "--scheme-outline-button": scheme.outline,
      "--scheme-input-background": scheme.input,
    };
    Object.entries(vars).forEach(([key, value]) => root.style.setProperty(key, value));

    const formWidth = Number(look.formWidth) || 600;
    root.style.setProperty("--form-width", `${formWidth}px`);
    root.style.setProperty("--form-image-width",
      `${Math.min(394, Math.max(1, ((Number(look.imageWidth) || 40) * formWidth) / 100))}px`);

    const ctx = { values: {}, checks: {}, otherText: {} };
    let current = 0;
    const content = el("div", { class: "live-preview__content" });
    const formElement = el("div", { class: "live-preview__form", role: "form" });

    function showErrors(pageNode) {
      let first = null;
      pageNode.querySelectorAll("[data-field]").forEach((node) => {
        node.querySelector(":scope > .sf-error")?.remove();
        const message = ctx.checks[node.dataset.field]?.();
        if (message) {
          node.append(el("div", { class: "sf-error", role: "alert", text: message }));
          first = first || node;
        }
      });
      first?.scrollIntoView({ block: "nearest" });
      return !first;
    }

    let nodes = [];
    const showPage = (index) => {
      current = index;
      nodes.forEach((node, i) => { node.hidden = i !== current; });
    };

    function footerFor(page, index) {
      const footer = page.useCustomFooter === true ? page.footer : data.footer;
      if (!footer || footer.visible === false) return null;
      const make = (text, onclick) => {
        const node = button({ class: "preview-footer-button", text, onclick,
          style: "background-color:var(--scheme-button);color:var(--scheme-button-label);width:auto" });
        if (footer.fullWidthButton) node.style.width = "100%";
        if (footer.buttonBackgroundColor) node.style.background = footer.buttonBackgroundColor;
        if (footer.buttonTextColor) node.style.color = footer.buttonTextColor;
        return node;
      };
      const last = index === pages.length - 1;
      const row = el("div", { css: "display:flex;flex-wrap:wrap;gap:8px;width:100%;align-items:center" },
        index > 0 && make(footer.previousText || "Previous", () => showPage(current - 1)),
        !last && make(footer.nextText || "Next", () => { if (showErrors(nodes[current])) showPage(current + 1); }),
        last && make(footer.submitText || "Send message", (e) => submit(e.currentTarget)),
        footer.showResetButton && make(footer.resetButtonText || "Reset", () => build()));
      if (footer.fullWidthButton) { row.style.flexDirection = "column"; row.style.alignItems = "stretch"; }
      else row.style.justifyContent = { center: "center", right: "flex-end" }[footer.buttonAlignment] || "flex-start";
      return el("div", { class: "preview-element preview-fixed-element sf-footer", css: "margin-top:10px" }, el("div", { class: "sf-stack", css: "gap:12px" },
        footer.text && el("p", { text: footer.text }),
        footer.content && rich(footer.content),
        footer.showDescriptionAtBottom && footer.bottomDescription && el("p", { class: "sf-desc", text: footer.bottomDescription }),
        row));
    }

    function build() {
      ctx.values = {};
      ctx.checks = {};
      ctx.otherText = {};
      nodes = pages.map((page, index) => el("div", { class: "preview-page", "data-page": page.id },
        renderHeader(page.useCustomHeader === true ? page.header : data.header, pages, index),
        renderRows(page, ctx),
        footerFor(page, index)));
      content.replaceChildren(...nodes);
      showPage(0);
    }

    function success() {
      const box = el("div", { class: "after-submit-preview", role: "status" },
        button({ class: "after-submit-preview__close", text: "×", "aria-label": "Close success message", onclick: () => box.remove() }),
        el("h3", { text: afterSubmit.title || "Thank you!" }),
        el("div", { class: "after-submit-preview__message" },
          safeHTML(afterSubmit.message || "Your form has been submitted successfully.")));
      return box;
    }

    let sending = false;
    async function submit(trigger) {
      if (sending) return;
      content.querySelectorAll(".sf-submit-error,.sf-success").forEach((n) => n.remove());
      const results = nodes.map(showErrors);
      const invalid = results.indexOf(false);
      if (invalid !== -1) { showPage(invalid); return; }

      sending = true;
      trigger.disabled = true;
      try {
        const response = await fetch(submitUrl(formId), {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            answers: Object.fromEntries(Object.entries(ctx.values).map(([key, value]) => {
              const typed = ctx.otherText[key] || "";
              if (value === "__other__") return [key, typed];
              return [key, Array.isArray(value) ? value.map((v) => (v === "__other__" ? typed : v)) : value];
            })),
          }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success) throw new Error(result.message || "Unable to submit the form.");

        const action = afterSubmit.action || "clear_form";
        if (action === "redirect") {
          const url = new URL(String(afterSubmit.redirectUrl || "").trim());
          if (["http:", "https:"].includes(url.protocol)) window.location.assign(url.href);
        } else if (action === "hide_form") {
          content.replaceChildren(success());
        } else {
          build();
          // Show on the last page's position: above the first page footer.
          const footer = nodes[0].querySelector(".sf-footer");
          if (footer) footer.before(success());
          else nodes[0].append(success());
        }
      } catch (error) {
        console.error("SyncForm submit failed:", error);
        trigger.before(el("div", { class: "sf-error sf-submit-error", role: "alert", text: error.message }));
      } finally {
        sending = false;
        trigger.disabled = false;
      }
    }

    build();

    // Images
    const imageUrl = look.formImage?.url || (typeof look.formImage === "string" ? look.formImage : "");
    const image = position !== "none" && imageUrl &&
      el("div", { class: "live-preview__image" }, el("img", { src: imageUrl, alt: look.formImage?.alt || "Form image" }));
    const data_ = el("div", { class: "live-preview__data" },
      el("div", { class: `live-preview__image-layout live-preview__image-layout--${position} ${image ? "live-preview__image-layout--has-image" : ""}` },
        position !== "right" && image, content, position === "right" && image));
    const background = look.backgroundImage?.url || (typeof look.backgroundImage === "string" ? look.backgroundImage : "");
    if (background) {
      data_.classList.add("live-preview__data--has-background-image");
      data_.style.backgroundImage = `url(${JSON.stringify(background)})`;
      data_.style.backgroundSize = "cover";
      data_.style.backgroundPosition = { top: "center top", bottom: "center bottom" }[look.backgroundPosition] || "center center";
    }
    formElement.append(data_);
    const body = el("div", { class: "live-preview__body" }, formElement);
    root.append(body);

    // Popup and floating layouts
    if (layout === "popup" || layout === "float") {
      const floating = layout === "float";
      const style = floating ? "floating" : look.popupButtonStyle || "floating";
      const place = (floating ? look.floatingButtonPosition : look.popupButtonPosition) || "bottom-right";
      const text = floating ? look.floatingButtonText : look.popupButtonText;
      const iconName = floating ? look.floatingButtonIcon : look.popupButtonIcon;
      const open = (state) => root.classList.toggle("live-preview--popup-open", state);
      body.addEventListener("click", (e) => { if (e.target === body) open(false); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") open(false); });
      formElement.prepend(button({ class: "preview-popup-close", text: "×", "aria-label": "Close", onclick: () => open(false) }));
      const launch = button({
        class: `preview-popup-button preview-popup-button--${style} preview-popup-button--${place} ${text ? "preview-popup-button--has-text" : ""}`,
        "aria-label": text || "Open form", onclick: () => open(),
      }, icon(iconName) || icon("EmailIcon"), text && el("span", { text }));
      if (style === "inline") root.prepend(el("div", { class: `preview-popup-button-inline preview-popup-button-inline--${place}` }, launch));
      else root.append(launch);
    }

    container.replaceChildren(root);
  }

  // ------------------------------------------------------------------
  // LOAD AND INITIALIZE
  // ------------------------------------------------------------------
  function fetchForm(formId) {
    if (!requests.has(formId)) {
      requests.set(formId, fetch(formUrl(formId))
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok || !result.success) throw new Error(result.message || "Unable to load form.");
          return result.form;
        })
        .catch((error) => { requests.delete(formId); throw error; }));
    }
    return requests.get(formId);
  }

  async function init(container) {
    if (processed.has(container)) return;
    processed.add(container);
    const formId = container.dataset.formId?.trim();
    if (!formId) {
      container.textContent = "Please provide a valid SyncForm Form ID.";
      return;
    }
    container.textContent = "Loading form...";
    try {
      const [form] = await Promise.all([fetchForm(formId), cssReady]);
      renderForm(container, form, formId);
    } catch (error) {
      console.error("SyncForm error:", error);
      processed.delete(container);
      container.textContent = "Unable to load this form. Please try again later.";
    }
  }

  function scan(root) {
    if (root instanceof Element && root.matches(".syncform-embed")) init(root);
    root.querySelectorAll?.(".syncform-embed").forEach(init);
  }

  scan(document);
  new MutationObserver((mutations) => {
    mutations.forEach((m) => m.addedNodes.forEach((n) => n instanceof Element && scan(n)));
  }).observe(document.documentElement, { childList: true, subtree: true });
})();