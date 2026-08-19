import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-page-placeholder',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './page-placeholder.component.html',
  styleUrl: './page-placeholder.component.scss'
})
export class PagePlaceholderComponent {
  readonly title = input.required<string>();
  readonly icon = input('info');
  readonly description = input('This page is a placeholder. Feature logic will be implemented in a later module.');
}
