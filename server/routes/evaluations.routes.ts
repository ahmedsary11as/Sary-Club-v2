import { Router, Response } from 'express';
import { queryAll, queryOne, execute, executeBatch } from '../db.js';
import { requireAuth, AuthenticatedRequest, logAudit } from '../auth.js';

export const evaluationsRouter = Router();

// GET /api/evaluations (list evaluations with player filter, date range)
evaluationsRouter.get('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { player_id, coach_id, startDate, endDate } = req.query;

  let sql = `
    SELECT 
      e.*,
      p.player_code,
      p.full_name as player_name,
      p.primary_position,
      p.profile_photo,
      u.name as coach_name,
      (SELECT COUNT(*) FROM evaluation_scores es WHERE es.evaluation_id = e.id) as scored_criteria_count
    FROM evaluations e
    JOIN players p ON e.player_id = p.id
    LEFT JOIN users u ON e.coach_id = u.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (player_id) {
    sql += ' AND e.player_id = ?';
    params.push(player_id);
  }
  if (coach_id) {
    sql += ' AND e.coach_id = ?';
    params.push(coach_id);
  }
  if (startDate && endDate) {
    sql += ' AND e.evaluation_date >= ? AND e.evaluation_date <= ?';
    params.push(startDate, endDate);
  }

  sql += ' ORDER BY e.evaluation_date DESC, e.created_at DESC';

  const evaluations = queryAll(sql, params);
  res.json({ evaluations });
});

// Helper to get rating scale info for a 0-100 score
function getRatingForScore(score: number, scales: any[]) {
  if (!scales || scales.length === 0) {
    if (score >= 85) return { rating: 'EXCELLENT', rating_ar: 'ممتاز', stars: 5, color: 'emerald' };
    if (score >= 75) return { rating: 'VERY GOOD', rating_ar: 'جيد جداً', stars: 4, color: 'blue' };
    if (score >= 60) return { rating: 'GOOD', rating_ar: 'جيد', stars: 4, color: 'teal' };
    if (score >= 45) return { rating: 'AVERAGE', rating_ar: 'متوسط', stars: 3, color: 'amber' };
    return { rating: 'NEEDS IMPROVEMENT', rating_ar: 'يحتاج إلى تطوير', stars: 2, color: 'rose' };
  }

  for (const s of scales) {
    if (score >= s.min_score && score <= s.max_score + 0.01) {
      return { rating: s.name, rating_ar: s.name_ar, stars: s.stars, color: s.color };
    }
  }
  return { rating: scales[scales.length - 1].name, rating_ar: scales[scales.length - 1].name_ar, stars: scales[scales.length - 1].stars, color: scales[scales.length - 1].color };
}

// GET /api/evaluations/:id (Complete detailed evaluation with category & criteria breakdowns)
evaluationsRouter.get('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;

  const evaluation = queryOne<any>(
    `SELECT 
      e.*,
      p.player_code,
      p.full_name as player_name,
      p.date_of_birth,
      p.primary_position,
      p.secondary_position,
      p.current_level,
      p.preferred_foot,
      p.profile_photo,
      u.name as coach_name
    FROM evaluations e
    JOIN players p ON e.player_id = p.id
    LEFT JOIN users u ON e.coach_id = u.id
    WHERE e.id = ?`,
    [id]
  );

  if (!evaluation) {
    res.status(404).json({ error: 'Evaluation not found.' });
    return;
  }

  const ratingScales = queryAll('SELECT * FROM evaluation_rating_scales WHERE active = 1 ORDER BY display_order ASC');

  // Fetch all scores mapped to their category and criterion details (LEFT JOIN for resilient historical access)
  const scores = queryAll(
    `SELECT 
      es.*,
      COALESCE(ec.category_id, 'other') as category_id,
      COALESCE(ec.name, es.criterion_id) as criterion_name,
      COALESCE(ec.name_ar, ec.name, es.criterion_id) as criterion_name_ar,
      COALESCE(ec.description, '') as criterion_description,
      COALESCE(ec.scoring_type, '0-100') as scoring_type,
      COALESCE(ec.min_score, 0) as min_score,
      COALESCE(ec.max_score, 100) as max_score,
      COALESCE(ec.weight, 1.0) as weight,
      COALESCE(cat.name, ec.category_id, 'Other') as category_name,
      COALESCE(cat.name_ar, cat.name, 'أخرى') as category_name_ar,
      COALESCE(cat.display_order, 99) as category_order,
      COALESCE(ec.display_order, 99) as criterion_order
    FROM evaluation_scores es
    LEFT JOIN evaluation_criteria ec ON es.criterion_id = ec.id
    LEFT JOIN evaluation_categories cat ON ec.category_id = cat.id
    WHERE es.evaluation_id = ?
    ORDER BY category_order ASC, criterion_order ASC`,
    [id]
  );

  // Group by category for radar chart, breakdown tables, and summaries
  const categoryMap: Record<string, any> = {};
  for (const s of scores) {
    const catId = s.category_id;
    if (!categoryMap[catId]) {
      categoryMap[catId] = {
        category_id: catId,
        category_name: s.category_name,
        category_name_ar: s.category_name_ar,
        category_order: s.category_order,
        scores: [],
        total_score: 0,
        count: 0,
      };
    }
    const scoreRating = getRatingForScore(Number(s.score), ratingScales);
    const enrichedScore = {
      ...s,
      rating_label: scoreRating.rating,
      rating_label_ar: scoreRating.rating_ar,
      stars: scoreRating.stars,
      color: scoreRating.color,
    };
    categoryMap[catId].scores.push(enrichedScore);
    categoryMap[catId].total_score += Number(s.score);
    categoryMap[catId].count += 1;
  }

  const categoryAverages = Object.values(categoryMap)
    .sort((a: any, b: any) => a.category_order - b.category_order)
    .map((cat: any) => {
      const avg = cat.count > 0 ? Number((cat.total_score / cat.count).toFixed(1)) : 0;
      const catRating = getRatingForScore(avg, ratingScales);
      return {
        category_id: cat.category_id,
        category_name: cat.category_name,
        category_name_ar: cat.category_name_ar,
        average_score: avg,
        rating_label: catRating.rating,
        rating_label_ar: catRating.rating_ar,
        stars: catRating.stars,
        color: catRating.color,
        scores_count: cat.count,
        scores: cat.scores,
      };
    });

  // Calculate top strengths and development areas from scores
  const sortedScores = [...scores].sort((a, b) => Number(b.score) - Number(a.score));
  const topStrengths = sortedScores.slice(0, 5);
  const developmentAreas = sortedScores.slice(-5).reverse();

  const evalRating = getRatingForScore(Number(evaluation.overall_score), ratingScales);

  res.json({
    evaluation: {
      ...evaluation,
      overall_rating: evaluation.overall_rating || evalRating.rating,
      overall_stars: evaluation.overall_stars || evalRating.stars,
      rating_color: evalRating.color,
    },
    scores: scores.map((s) => ({
      ...s,
      ...getRatingForScore(Number(s.score), ratingScales),
    })),
    categoryAverages,
    topStrengths,
    developmentAreas,
    ratingScales,
  });
});

// POST /api/evaluations (Record dynamic evaluation with multiple criterion scores)
evaluationsRouter.post('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const {
    player_id,
    coach_id,
    evaluation_date,
    scores = [], // Array of { criterion_id, score, comment }
    advantages = '',
    disadvantages = '',
    improvements = '',
    strengths_summary = '',
    weaknesses_summary = '',
    general_notes = '',
    starting_score,
    target_score,
    target_date,
  } = req.body;

  if (!player_id || !evaluation_date) {
    res.status(400).json({ error: 'Player and evaluation date are required.' });
    return;
  }

  if (!Array.isArray(scores) || scores.length === 0) {
    res.status(400).json({ error: 'At least one criterion score is required.' });
    return;
  }

  // Load criteria and categories map to compute category scores and overall score
  const allCriteria = queryAll<any>('SELECT id, category_id, weight, min_score, max_score FROM evaluation_criteria');
  const critMap = new Map<string, any>(allCriteria.map((c) => [c.id, c]));

  let totalScoreSum = 0;
  let totalWeights = 0;

  const categoryScoreSums: Record<string, { sum: number; count: number }> = {
    technical: { sum: 0, count: 0 },
    physical: { sum: 0, count: 0 },
    tactical: { sum: 0, count: 0 },
    psychological: { sum: 0, count: 0 },
  };

  for (const item of scores) {
    if (!item.criterion_id) continue;
    const crit = critMap.get(item.criterion_id);
    const weight = crit?.weight || 1.0;
    const scoreVal = Math.min(100, Math.max(0, Number(item.score || 0)));

    totalScoreSum += scoreVal * weight;
    totalWeights += weight;

    const cat = crit?.category_id;
    if (cat && categoryScoreSums[cat]) {
      categoryScoreSums[cat].sum += scoreVal;
      categoryScoreSums[cat].count += 1;
    }
  }

  const overall_score = totalWeights > 0 ? Number((totalScoreSum / totalWeights).toFixed(1)) : 70.0;

  const technical_score = categoryScoreSums.technical.count > 0 
    ? Number((categoryScoreSums.technical.sum / categoryScoreSums.technical.count).toFixed(1))
    : 0;
  const physical_score = categoryScoreSums.physical.count > 0 
    ? Number((categoryScoreSums.physical.sum / categoryScoreSums.physical.count).toFixed(1))
    : 0;
  const tactical_score = categoryScoreSums.tactical.count > 0 
    ? Number((categoryScoreSums.tactical.sum / categoryScoreSums.tactical.count).toFixed(1))
    : 0;
  const psychological_score = categoryScoreSums.psychological.count > 0 
    ? Number((categoryScoreSums.psychological.sum / categoryScoreSums.psychological.count).toFixed(1))
    : 0;

  const ratingScales = queryAll('SELECT * FROM evaluation_rating_scales WHERE active = 1 ORDER BY display_order ASC');
  const ratingInfo = getRatingForScore(overall_score, ratingScales);

  const id = 'eval_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const now = new Date().toISOString();
  const coachId = coach_id || req.user?.id;

  execute(
    `INSERT INTO evaluations (
      id, player_id, coach_id, evaluation_date, overall_score,
      overall_rating, overall_stars,
      technical_score, physical_score, tactical_score, psychological_score,
      advantages, disadvantages, improvements,
      strengths_summary, weaknesses_summary, general_notes,
      starting_score, target_score, target_date,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      player_id,
      coachId,
      evaluation_date,
      overall_score,
      ratingInfo.rating,
      ratingInfo.stars,
      technical_score,
      physical_score,
      tactical_score,
      psychological_score,
      advantages || strengths_summary || '',
      disadvantages || weaknesses_summary || '',
      improvements || '',
      strengths_summary || advantages || '',
      weaknesses_summary || disadvantages || '',
      general_notes || '',
      starting_score ? Number(starting_score) : null,
      target_score ? Number(target_score) : null,
      target_date || null,
      now,
      now,
    ]
  );

  // Insert individual scores
  for (const item of scores) {
    if (!item.criterion_id) continue;
    const scoreId = 'es_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    execute(
      `INSERT INTO evaluation_scores (id, evaluation_id, criterion_id, score, comment, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        scoreId,
        id,
        item.criterion_id,
        Number(item.score || 0),
        item.comment || '',
        now,
      ]
    );
  }

  const player = queryOne<any>('SELECT full_name FROM players WHERE id = ?', [player_id]);
  logAudit(req.user?.id, req.user?.name, 'CREATE_EVALUATION', 'evaluation', id, {
    player_name: player?.full_name,
    overall_score,
    overall_rating: ratingInfo.rating,
    scores_count: scores.length,
  });

  res.status(201).json({
    message: 'Evaluation recorded successfully',
    evaluationId: id,
    overall_score,
    overall_rating: ratingInfo.rating,
    overall_stars: ratingInfo.stars,
    technical_score,
    physical_score,
    tactical_score,
    psychological_score,
  });
});

// GET /api/evaluations/compare (Compare two evaluations for a player)
evaluationsRouter.get('/compare/:idA/:idB', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { idA, idB } = req.params;

  const evalA = queryOne<any>('SELECT * FROM evaluations WHERE id = ?', [idA]);
  const evalB = queryOne<any>('SELECT * FROM evaluations WHERE id = ?', [idB]);

  if (!evalA || !evalB) {
    res.status(404).json({ error: 'One or both evaluations not found.' });
    return;
  }

  const scoresA = queryAll<any>(
    `SELECT es.*, ec.name as criterion_name, ec.name_ar as criterion_name_ar, cat.name as category_name, cat.name_ar as category_name_ar
     FROM evaluation_scores es
     JOIN evaluation_criteria ec ON es.criterion_id = ec.id
     JOIN evaluation_categories cat ON ec.category_id = cat.id
     WHERE es.evaluation_id = ?`,
    [idA]
  );

  const scoresB = queryAll<any>(
    `SELECT es.*, ec.name as criterion_name, ec.name_ar as criterion_name_ar, cat.name as category_name, cat.name_ar as category_name_ar
     FROM evaluation_scores es
     JOIN evaluation_criteria ec ON es.criterion_id = ec.id
     JOIN evaluation_categories cat ON ec.category_id = cat.id
     WHERE es.evaluation_id = ?`,
    [idB]
  );

  const comparisonMap: Record<string, any> = {};

  for (const a of scoresA) {
    comparisonMap[a.criterion_id] = {
      criterion_id: a.criterion_id,
      criterion_name: a.criterion_name,
      criterion_name_ar: a.criterion_name_ar,
      category_name: a.category_name,
      category_name_ar: a.category_name_ar,
      score_a: Number(a.score),
      score_b: 0,
      diff: 0,
    };
  }

  for (const b of scoresB) {
    if (comparisonMap[b.criterion_id]) {
      comparisonMap[b.criterion_id].score_b = Number(b.score);
      comparisonMap[b.criterion_id].diff = Number((Number(b.score) - comparisonMap[b.criterion_id].score_a).toFixed(1));
    } else {
      comparisonMap[b.criterion_id] = {
        criterion_id: b.criterion_id,
        criterion_name: b.criterion_name,
        criterion_name_ar: b.criterion_name_ar,
        category_name: b.category_name,
        category_name_ar: b.category_name_ar,
        score_a: 0,
        score_b: Number(b.score),
        diff: Number(b.score),
      };
    }
  }

  res.json({
    evalA,
    evalB,
    comparison: Object.values(comparisonMap),
  });
});

// DELETE /api/evaluations/:id
evaluationsRouter.delete('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  execute('DELETE FROM evaluation_scores WHERE evaluation_id = ?', [id]);
  execute('DELETE FROM evaluations WHERE id = ?', [id]);
  logAudit(req.user?.id, req.user?.name, 'DELETE_EVALUATION', 'evaluation', id);
  res.json({ message: 'Evaluation deleted successfully' });
});
