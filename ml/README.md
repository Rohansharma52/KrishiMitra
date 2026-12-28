# Leaf model

An image classifier that runs inside the farmer's browser. It recognises 21 problems and healthy leaves of apple, grape, maize, chilli and capsicum, potato and tomato, and has one more class for other plants.

## Why it exists

A hosted AI has a request limit, needs a signal and sees the farmer's photo. This model has no limit, works offline after the first visit, and the photo stays on the phone. The hosted AI is asked only when this one is not sure, or for other crops.

## Results

All test photos were kept out of training. Photos of one leaf were never split between training and test as far as the dataset's leaf records allow; 13,815 photos have no record and were grouped by neighbouring file numbers instead.

| Test set, crop named by the farmer | Photos | Right | Answers alone | Right when it does |
| --- | --- | --- | --- | --- |
| Field photos (PlantDoc test split), in Chrome | 177 | **73.4%** | 93 photos | **82.8%** |
| Field photos, in PyTorch | 177 | 76.3% | 92 photos | 84.8% |
| Laboratory photos (PlantVillage), in PyTorch | 2037 | 98.3% | 1920 photos | 99.5% |

Without the crop, field accuracy is 72.5% and the right answer is among the first three in 95.3%.

**The field number is the honest one.** Laboratory photos show one leaf on a plain background, which no farmer takes. The app shows farmers the field number. With 177 field photos the uncertainty is about 7 points either way.

| Crop, in PyTorch | Laboratory | Field |
| --- | --- | --- |
| Apple | 100.0% of 296 | 82.8% of 29 |
| Grape | 99.6% of 277 | 100.0% of 20 |
| Maize | 96.6% of 320 | 69.2% of 26 |
| Pepper | 97.5% of 160 | 94.1% of 17 |
| Potato | 100.0% of 184 | 62.5% of 16 |
| Tomato | 97.8% of 800 | 68.1% of 69 |

## Rules for answering

- Temperature (0.75) and the confidence limit (0.82) were chosen on 260 validation field photos, aiming at 90% right. On the test photos it reached less than that, so the app says "Fairly sure", never "Sure".
- When the crop is not named, 90% was never reached in validation, so the model then only suggests.
- An unsure "healthy" is never shown.

## Limits

- Weakest on field photos of potato, tomato and maize. Grey leaf spot and northern leaf blight of maize are often confused.
- There are few field photos for some classes, and grape esca, grape leaf blight, apple black rot, potato healthy, tomato target spot have none, so their field accuracy is unknown.
- Most photos are not from India. Local varieties and local diseases were not tested.
- A photo cannot confirm a disease.

## How it runs in the browser

`runtime/leafnet.c` is a purpose-built engine of about 170 lines that compiles to 5 KB of WebAssembly with SIMD. A general runtime would add 14 MB. Weights are int8 per channel (3.4 MB) and expanded once at load. A test compares its output with PyTorch on three field photos. It takes about 30 ms per image on a 2-core server and has not been timed on a low-cost phone.

## Reproduce

```bash
pip install torch efficientnet-lite-pytorch efficientnet-lite0-pytorch-model pillow numpy playwright ziglang
# In DATA: PlantVillage as pv/ and PlantDoc as plantdoc/, with net.py, prep.py and train.py
cd DATA && python prep.py && python train.py       # about 70 minutes on two CPU cores
python ml/evaluate.py DATA ml/results.json         # accuracy
sh ml/runtime/build.sh                             # leafnet.wasm
python ml/finish.py DATA .                         # leaf-v1.bin and test photos
python ml/browser_check.py DATA http://127.0.0.1:5199
```

## Credits

- [PlantVillage](https://github.com/spMohanty/PlantVillage-Dataset), Hughes and Salathé, 2015
- [PlantDoc](https://github.com/pratikkayal/PlantDoc-Dataset), Singh et al., 2020, CC BY 4.0. The three photos in `tests/fixtures` come from it, cropped and resized.
- EfficientNet-Lite0 with ImageNet weights
