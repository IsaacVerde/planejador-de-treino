import express from "express";
import axios from "axios";
import 'dotenv/config';

// Configuração básica do App
const app = express();
const port = 3000;

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

// Configura o EJS
app.set("view engine", "ejs");

// Nossas chaves e URLs
const NINJAS_API_URL = "https://api.api-ninjas.com/v1/exercises";
const NINJAS_API_KEY = process.env.API_KEY;
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
const YOUTUBE_API_URL = "https://www.googleapis.com/youtube/v3/search";

// Rota principal (GET)
app.get("/", (req, res) => {
    res.render("index.ejs");
});

// Rota para gerar o treino (POST)
app.post("/workout", async (req, res) => {
    const muscle = req.body.muscle;
    const location = req.body.location;

    try {
        // ETAPA 1: Buscar os exercícios na API-Ninjas
        const exercisesResponse = await axios.get(NINJAS_API_URL, {
            params: { muscle: muscle },
            headers: { 'X-Api-Key': NINJAS_API_KEY },
        });

        let exercises = exercisesResponse.data;

        // ETAPA 2: O Filtro Inteligente
        if (location === "home") {
            exercises = exercises.filter(exercise => exercise.equipment === "body_only");
        }

        const workoutPlan = exercises.slice(0, 3); // Reduzimos para 3 para não sobrecarregar a API do YouTube

        // ETAPA 3: A MÁGICA DO YOUTUBE!
        // Para cada exercício, criamos uma "promessa" de buscar um vídeo no YouTube
        const videoPromises = workoutPlan.map(exercise => {
            return axios.get(YOUTUBE_API_URL, {
                params: {
                    part: 'snippet',
                    q: `${exercise.name} exercise tutorial`,
                    key: YOUTUBE_API_KEY,
                    type: 'video',
                    maxResults: 1
                }
            });
        });

        // Promise.all executa todas as buscas ao mesmo tempo e espera todas terminarem
        const videoResponses = await Promise.all(videoPromises);

        // Adicionamos o ID do vídeo encontrado a cada exercício do nosso plano
        for (let i = 0; i < workoutPlan.length; i++) {
            if (videoResponses[i].data.items.length > 0) {
                workoutPlan[i].videoId = videoResponses[i].data.items[0].id.videoId;
            }
        }
        
        // ETAPA 4: Renderizar a página com todos os dados
        res.render("index.ejs", { 
            workout: workoutPlan,
            lastSelection: { muscle: muscle, location: location } 
        });

    } catch (error) {
        console.error("Erro na chamada da API:", error.response ? error.response.data : "Erro desconhecido");
        res.render("index.ejs", { 
            error: "Não foi possível gerar o treino. Verifique suas chaves de API.",
            lastSelection: { muscle: muscle, location: location }
        });
    }
});

// Inicia o servidor
app.listen(port, () => {
    console.log(`Servidor rodando em http://localhost:${port}`);
});