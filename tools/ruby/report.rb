#!/usr/bin/env ruby
# Dependency-free standalone HTML summary generator for AccessLens v1 JSON exports.
require 'json'
require 'cgi'
require 'time'

if ARGV.length < 2 || ARGV.length > 2
  warn 'usage: ruby report.rb <project.json> <output.html>'
  exit 2
end

begin
  project = JSON.parse(File.read(ARGV[0], encoding: 'UTF-8'))
  raise 'Expected schemaVersion 1.' unless project['schemaVersion'] == 1
  %w[organisations buildings floors observations tasks].each do |key|
    raise "Missing or invalid #{key} array." unless project[key].is_a?(Array)
  end
  observations = project['observations']
  tasks = project['tasks']
  priorities = Hash.new(0)
  observations.each do |item|
    ratings = [item.fetch('impact', 3), item.fetch('peopleAffected', 3), item.fetch('frequency', 3), item.fetch('urgency', 3), 6 - item.fetch('alternatives', 3), 6 - item.fetch('effort', 3), 6 - item.fetch('costBand', 3)]
    weights_map = project['weights'] || { 'impact'=>25, 'peopleAffected'=>20, 'frequency'=>15, 'urgency'=>20, 'alternativesGap'=>10, 'effortEase'=>5, 'affordability'=>5 }
    keys = %w[impact peopleAffected frequency urgency alternativesGap effortEase affordability]
    weights = keys.map { |key| [weights_map.fetch(key, 0).to_f, 0].max }
    total = weights.sum
    raise 'Priority weights must not all be zero.' if total <= 0
    score = ratings.zip(weights).sum { |rating, weight| rating * weight } / total * 20
    label = score >= 80 ? 'Critical' : score >= 65 ? 'High' : score >= 45 ? 'Moderate' : 'Low'
    priorities[label] += 1
  end
  categories = observations.map { |item| item['category'] || 'Uncategorised' }.tally.sort.to_h
  rows = lambda do |hash|
    hash.map { |key, value| "<tr><th>#{CGI.escapeHTML(key.to_s)}</th><td>#{CGI.escapeHTML(value.to_s)}</td></tr>" }.join
  end
  totals = {
    'Organisations' => project['organisations'].length,
    'Buildings' => project['buildings'].length,
    'Floors' => project['floors'].length,
    'Observations' => observations.length,
    'Unresolved observations' => observations.count { |item| item['status'] != 'resolved' },
    'Improvement actions' => tasks.length,
    'Completed actions' => tasks.count { |item| item['status'] == 'completed' },
    'Task estimates (INR)' => tasks.sum { |item| [item.fetch('estimatedCost', 0).to_f, 0].max }.round(2)
  }
  title = 'AccessLens offline report'
  html = <<~HTML
    <!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>#{title}</title>
    <style>body{font:15px/1.55 system-ui,sans-serif;max-width:900px;margin:40px auto;padding:0 20px;color:#1b2937}table{border-collapse:collapse;width:100%;margin:15px 0}td,th{text-align:left;padding:9px;border-bottom:1px solid #ddd}.notice{background:#fff3d6;border-left:4px solid #9a6410;padding:12px}</style>
    <h1>AccessLens · Local assessment summary</h1><p>Generated #{Time.now.iso8601}. This document is derived from an exported local project file.</p>
    <h2>Workspace totals</h2><table>#{rows.call(totals)}</table><h2>Priority distribution</h2><table>#{rows.call(priorities.sort.to_h)}</table><h2>Category distribution</h2><table>#{rows.call(categories)}</table>
    <p class="notice">Priority scores are user-input-based planning signals. This report is not a legal compliance certificate or a professional access assessment.</p></html>
  HTML
  File.write(ARGV[1], html, mode: 'w', encoding: 'UTF-8')
  puts "Report written to #{ARGV[1]}"
rescue JSON::ParserError, SystemCallError, KeyError, ArgumentError => error
  warn "accesslens-report: #{error.message}"
  exit 1
end
