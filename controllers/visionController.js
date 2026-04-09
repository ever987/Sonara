const fs = require('fs').promises;

const visionController = {
    analyzeImage: async (imagePath) => {
        await fs.readFile(imagePath);

        const simulatedTags = ['neon', 'party', 'drinks', 'energetic', 'relax', 'calm', 'happy'];
        const tag = simulatedTags[Math.floor(Math.random() * simulatedTags.length)];

        if (['energetic', 'party', 'happy'].includes(tag)) {
            return 'energetic';
        }
        if (['relax', 'calm'].includes(tag)) {
            return 'calm';
        }
        return 'energetic';
    }
};

module.exports = visionController;