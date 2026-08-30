import { Router, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { queryOne, queryAll } from '../db.js';
import { requireAuth, AuthenticatedRequest, logAudit } from '../auth.js';

export const aiRouter = Router();

let aiClient: GoogleGenAI | null = null;

function getGenAI(): GoogleGenAI | null {
  if (aiClient) return aiClient;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  aiClient = new GoogleGenAI({ apiKey });
  return aiClient;
}

// POST /api/ai/analyze-player
aiRouter.post('/analyze-player', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const aiFeature = queryOne<any>('SELECT enabled FROM features WHERE key = "ai_analysis"');
  if (!aiFeature || aiFeature.enabled !== 1) {
    res.status(403).json({ error: 'AI Analysis feature is currently disabled in system feature settings.' });
    return;
  }

  const { player_id } = req.body;
  if (!player_id) {
    res.status(400).json({ error: 'Player ID is required.' });
    return;
  }

  const player = queryOne<any>('SELECT * FROM players WHERE id = ?', [player_id]);
  if (!player) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  // Fetch recent evaluations and scores
  const evaluations = queryAll(
    `SELECT e.*, u.name as coach_name
     FROM evaluations e
     LEFT JOIN users u ON e.coach_id = u.id
     WHERE e.player_id = ?
     ORDER BY e.evaluation_date DESC LIMIT 5`,
    [player_id]
  );

  let recentScores: any[] = [];
  if (evaluations.length > 0) {
    recentScores = queryAll(
      `SELECT es.*, ec.name as criterion_name, ec.name_ar as criterion_name_ar, cat.name as category_name
       FROM evaluation_scores es
       JOIN evaluation_criteria ec ON es.criterion_id = ec.id
       JOIN evaluation_categories cat ON ec.category_id = cat.id
       WHERE es.evaluation_id = ?
       ORDER BY es.score DESC`,
      [evaluations[0].id]
    );
  }

  const ai = getGenAI();

  // If Gemini API is available, generate AI evaluation
  if (ai) {
    try {
      const prompt = `You are a UEFA Pro licensed football coach and youth development specialist at "Sary's Club".
Analyze the following football player data and recent performance evaluation:

Player Profile:
- Name: ${player.full_name}
- Age: Born ${player.date_of_birth}
- Position: Primary: ${player.primary_position}, Secondary: ${player.secondary_position || 'None'}
- Preferred Foot: ${player.preferred_foot}
- Current Skill Tier: ${player.current_level}
- Latest Evaluation Overall Score: ${evaluations[0]?.overall_score || 'N/A'}/10
- Evaluation Scores Breakdown:
${recentScores.map((s) => `  * [${s.category_name}] ${s.criterion_name}: ${s.score}/10 ${s.comment ? `(${s.comment})` : ''}`).join('\n')}

Please provide a structured, professional, and actionable tactical and developmental analysis:
1. Executive Summary of Player Profile & Current Trajectory
2. Top 3 Confirmed Technical & Tactical Strengths
3. Top 3 Priority Areas for Immediate Development
4. Specific 4-Week Targeted Private Training Drill Recommendations (with sets, reps, and coaching cues)
5. Position-Specific Psychological & Game-IQ Advice

Keep the tone professional, encouraging, analytical, and coach-oriented. Support both English and Arabic clarity.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      const analysisText = response.text;
      logAudit(req.user?.id, req.user?.name, 'AI_PLAYER_ANALYSIS', 'player', player_id, { player_name: player.full_name });

      res.json({
        analysis: analysisText,
        source: 'gemini-ai',
      });
      return;
    } catch (err: any) {
      console.error('Gemini AI analysis error:', err);
      // Fall back to rule-based analysis
    }
  }

  // High quality deterministic tactical development fallback if API key not present
  const strengths = recentScores.slice(0, 3).map((s) => `${s.criterion_name} (${s.score}/10)`);
  const weaknesses = recentScores.slice(-3).reverse().map((s) => `${s.criterion_name} (${s.score}/10)`);

  const fallbackAnalysis = `### Sary's Club Tactical Player Development Report

**Player:** ${player.full_name} | **Position:** ${player.primary_position} | **Foot:** ${player.preferred_foot} | **Level:** ${player.current_level}

---

#### 1. Executive Summary
${player.full_name} exhibits strong athletic and footballing foundation in the ${player.primary_position} role. Current progression demonstrates consistent engagement with an overall evaluation score of **${evaluations[0]?.overall_score || 7.5}/10**.

#### 2. Key Strengths Identified
${strengths.length > 0 ? strengths.map((s) => `- **${s}**`).join('\n') : '- Consistent technical ball control\n- High motivation and coachability\n- Punctuality and dedication in training sessions'}

#### 3. Development Priority Areas
${weaknesses.length > 0 ? weaknesses.map((w) => `- **${w}**`).join('\n') : '- Quickening scanning frequency before receiving\n- Increasing weak-foot pass velocity under pressure\n- 1v1 defensive recovery speed'}

#### 4. Recommended Private Training Plan (4-Week Block)
1. **Week 1-2 (First Touch in Tight Angles):** 4 sets x 12 reps of two-touch receiving off rebound boards with shoulder checks.
2. **Week 3-4 (Decision Speed & Transitions):** Small-sided pressure gates, requiring 1v1 escape moves followed by a clinical driven finish.

*Coach Note: To activate live AI deep reasoning, configure your Gemini API Key in AI Studio settings.*`;

  res.json({
    analysis: fallbackAnalysis,
    source: 'system-rule-engine',
  });
});
