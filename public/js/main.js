// Vérifie que le backend Flask répond (utile juste après un déploiement).
const status = document.getElementById("api-status");

if (status) {
  fetch("/api/health")
    .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
    .then((data) => {
      status.textContent = `API OK — ${data.env}, commit ${data.commit}`;
      status.classList.add("ok");
    })
    .catch((err) => {
      status.textContent = `L'API ne répond pas (${err}).`;
      status.classList.add("err");
    });
}
