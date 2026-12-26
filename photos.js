const photos = [
  ["Worli skyline from the racecourse", "Worli Skyline", "Creater903a", "CC0"],
  [
    "Bandra–Worli Sea Link",
    "Bandra-Worli Sealink 21",
    "Devansh15",
    "CC BY-SA 4.0",
  ],
  [
    "South Mumbai skyline",
    "Lower Parel with the Twin Towers of the Imperial and the Antillia, The World's most expensive house in South Mumbai",
    "Whoeverblocksmeisamotherfu*ker",
    "CC BY-SA 4.0",
  ],
  [
    "Marine Drive",
    "Mumbai 03-2016 27 skyline at Marine Drive",
    "A.Savin",
    "FAL",
  ],
  ["Bandra Kurla Complex", "BKC - panoramio", "Udaykumar PR", "CC BY 3.0"],
  ["Gateway of India", "Mumbai 03-2016 30 Gateway of India", "A.Savin", "FAL"],
  [
    "Mumbai from the waterfront",
    "Mumbai Bandra-Worli Sea Link",
    "Rutiknatekar",
    "CC BY-SA 4.0",
  ],
];
const licenses = {
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
  FAL: "https://artlibre.org/licence/lal/en/",
};

export function showLocationPhoto(dialog, index) {
  const [caption, file, author, license] = photos[index];
  const source =
    "https://commons.wikimedia.org/wiki/File:" +
    encodeURIComponent(file.replaceAll(" ", "_")) +
    ".jpg";
  dialog.querySelector("section").innerHTML = `
 <figure class="location-shot">
 <img src="/locations/${index}.jpg" alt="${caption}">
 <figcaption>${caption}<small>Photo by <a href="${source}" target="_blank" rel="noopener">${author}</a> · Wikimedia Commons · <a href="${licenses[license]}" target="_blank" rel="noopener">${license}</a></small></figcaption>
 </figure>`;
  dialog.showModal();
}
