# Leaf model

An image classifier that runs inside the farmer's browser. It knows 36 problems and the healthy leaves of nine crops: wheat, cotton, rice, tomato, potato, maize, chilli and capsicum, apple and grape. One more class stands for other plants.

## Why it exists

A hosted AI has a request limit, needs a signal and sees the farmer's photo. This model has no limit, works offline after the first visit, and the photo stays on the phone. The hosted AI is asked only when this one is not sure, or for other crops.

## Results

Measured with the original photo files through the app's own code in Chrome, with the crop named by the farmer. No test photo, and no copy or crop of one, was used in training.

| Field photos of | Photos | Right | Answers alone |
| --- | --- | --- | --- |
| Wheat | 541 | 91.9% | 523 photos, 93.3% right |
| Cotton | 188 | 94.7% | 184 photos, 96.2% right |
| Rice | 108 | 91.7% | never |
| Tomato | 130 | 73.1% | 87 photos, 86.2% right |
| Potato | 25 | 84.0% | 19 photos, 89.5% right |
| Maize | 52 | 86.5% | 47 photos, 87.2% right |
| Apple | 59 | 86.4% | 47 photos, 93.6% right |
| Grape | 41 | 90.2% | 38 photos, 92.1% right |
| Chilli and capsicum | 26 | 100.0% | 20 photos, 100.0% right |
| **Six older crops together** | 333 | **82.6%** | 258 photos, 89.9% right |

On the same 333 photos the first version was right 75.4% of the time (tomato 65%). On laboratory photos this version reaches 97.6%, which says little about a real field.

With 333 photos the uncertainty is about 4 points either way. For chilli, potato and grape alone it is 10 points or more.

## Mistakes in public data that would have flattered the result

- **Leaves cut out of test photos.** PlantDoc is published twice, once as whole photos and once with a box around each leaf, and the two are split differently. Training on the boxes put pieces of 77 test photos into training. Those photos were taken out of the test (`find_leaks.py`).
- **Turned copies.** The public rice set holds each photo up to nine times, rotated and mirrored. A random split puts copies on both sides. Here all copies of a photo stay together.
- **Bursts of one leaf.** Neighbouring cotton photos often show the same leaf, so whole runs of 25 go to one side and the photos at the borders are left out of the test.
- **Wrong "healthy" photos.** The healthy rice photos that came with the rice set show ears, not leaves. They were not used. The model therefore cannot recognise a healthy rice leaf, and for rice it never answers alone.

## Rules for answering

- The confidence limits aim at 90% right. For wheat and cotton they were chosen on separate validation photos. For the older crops the field test was cut in two and each half judged with the limit chosen on the other, which gave 89.6%.
- The app says "Fairly sure", never "Sure". When the crop is not named, the model only suggests.
- An unsure "healthy" is never shown.

## Limits

- Tomato is still the weakest. Bacterial spot, septoria and target spot look alike even to people.
- Wheat, cotton and rice were tested on photos from the same collections they were trained on, though never the same photo. In another region the results will be lower.
- PlantDoc comes from India-based researchers but its photos come from the internet. Cotton is from Bangladesh, rice from Odisha. No test was made on photos taken by this app's own users.
- A photo cannot confirm a disease.

## How it runs in the browser

`runtime/leafnet.c` is a purpose-built engine of about 170 lines that compiles to 5 KB of WebAssembly with SIMD. A general runtime would add 14 MB. Weights are int8 per channel (3.4 MB) and expanded once at load. A test compares its output with PyTorch on three test photos. It takes about 30 ms per image on a 2-core server and has not been timed on a low-cost phone.

## Reproduce

```bash
pip install torch efficientnet-lite-pytorch efficientnet-lite0-pytorch-model pillow numpy playwright ziglang
# In a data folder with the photo sets below: the first version, then this one
python prep.py && python train_first.py      # 70 minutes on two CPU cores
python data.py && python train.py            # 2 hours
python find_leaks.py && python evaluate.py ema2.pt
python finish.py APP && python browser_check.py APP http://127.0.0.1:5199
sh APP/ml/runtime/build.sh                   # leafnet.wasm
```

## Credits

- [PlantVillage](https://github.com/spMohanty/PlantVillage-Dataset), Hughes and Salathé, 2015
- [PlantDoc](https://github.com/pratikkayal/PlantDoc-Dataset) and its [boxes](https://github.com/pratikkayal/PlantDoc-Object-Detection-Dataset), Singh et al., 2020, CC BY 4.0
- [Field-PlantVillage and Syn-PlantVillage](https://github.com/PatrickGui/FPDR), Gui et al., 2021. No licence is stated, so none of these photos are included here.
- [WheatDisease v1.0](https://khaos.uma.es/isidros-opendata/), KHAOS group, University of Málaga, from Verma, 2024, CC BY 4.0
- [SAR-CLD-2024](https://doi.org/10.17632/b3jy2p6k8w.1) cotton leaves, Bishshash et al., 2024, CC BY 4.0
- [Rice leaf disease images](https://doi.org/10.17632/fwcj7stb8r.1), Sethy et al., 2020
- EfficientNet-Lite0 with ImageNet weights

`tests/fixtures` holds one test photo each from PlantDoc, WheatDisease and SAR-CLD-2024, cropped and resized.
